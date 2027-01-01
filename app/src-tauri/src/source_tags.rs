//! Folder-level tags: tags attached to a source folder are applied to every document in that folder
//! (including documents scanned later).

use std::collections::HashMap;
use std::path::Path;
use std::time::Duration;

use anyhow::{anyhow, Result};
use rusqlite::{params, Connection};

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS source_tags (
    source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (source_id, tag_id)
);
"#;

fn open(db: &Path) -> Result<Connection> {
    let conn = Connection::open(db)?;
    conn.busy_timeout(Duration::from_secs(30))?;
    conn.execute_batch("PRAGMA foreign_keys = ON;")?;
    Ok(conn)
}

pub(crate) fn init(db: &Path) -> Result<()> {
    open(db)?.execute_batch(SCHEMA)?;
    Ok(())
}

/// Tags of every source folder, keyed by source id.
pub(crate) fn by_source(db: &Path) -> Result<HashMap<i64, Vec<String>>> {
    let conn = open(db)?;
    let mut stmt = conn.prepare(
        "SELECT st.source_id, t.name
         FROM source_tags st JOIN tags t ON t.id = st.tag_id
         ORDER BY t.name",
    )?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?;
    let mut out: HashMap<i64, Vec<String>> = HashMap::new();
    for row in rows {
        let (id, name) = row?;
        out.entry(id).or_default().push(name);
    }
    Ok(out)
}

/// Replaces the tags of one source folder and keeps the documents of that folder in sync.
pub(crate) fn set(db: &Path, source_id: i64, tags: &[String]) -> Result<()> {
    let mut conn = open(db)?;
    let tx = conn.transaction()?;
    let exists: bool = tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM sources WHERE id = ?1 AND removing = 0)",
        [source_id],
        |r| r.get(0),
    )?;
    if !exists {
        return Err(anyhow!("folder {source_id} not found"));
    }

    let mut names: Vec<String> = Vec::new();
    for raw in tags {
        let name = raw.trim();
        if name.is_empty() || names.iter().any(|n| n.to_lowercase() == name.to_lowercase()) {
            continue;
        }
        names.push(name.to_string());
    }

    let old_ids: Vec<i64> = {
        let mut stmt = tx.prepare("SELECT tag_id FROM source_tags WHERE source_id = ?1")?;
        let rows = stmt.query_map([source_id], |r| r.get(0))?;
        rows.collect::<rusqlite::Result<_>>()?
    };

    let mut new_ids = Vec::new();
    for name in &names {
        tx.execute("INSERT OR IGNORE INTO tags(name) VALUES (?1)", [name])?;
        let id: i64 = tx.query_row("SELECT id FROM tags WHERE name = ?1", [name], |r| r.get(0))?;
        new_ids.push(id);
    }

    // a folder tag that was removed also leaves the documents of that folder
    for id in old_ids {
        if !new_ids.contains(&id) {
            tx.execute(
                "DELETE FROM document_tags WHERE tag_id = ?1
                 AND document_id IN (SELECT id FROM documents WHERE source_id = ?2)",
                params![id, source_id],
            )?;
        }
    }

    tx.execute("DELETE FROM source_tags WHERE source_id = ?1", [source_id])?;
    for id in new_ids {
        tx.execute(
            "INSERT OR IGNORE INTO source_tags(source_id, tag_id) VALUES (?1, ?2)",
            params![source_id, id],
        )?;
    }
    tx.execute(
        "INSERT OR IGNORE INTO document_tags(document_id, tag_id)
         SELECT d.id, st.tag_id
         FROM documents d JOIN source_tags st ON st.source_id = d.source_id
         WHERE d.source_id = ?1",
        [source_id],
    )?;
    tx.commit()?;
    Ok(())
}

/// Applies every folder's tags to its documents (used after a scan has listed new files).
pub(crate) fn apply_all(db: &Path) -> Result<()> {
    let conn = open(db)?;
    conn.execute(
        "INSERT OR IGNORE INTO document_tags(document_id, tag_id)
         SELECT d.id, st.tag_id
         FROM documents d JOIN source_tags st ON st.source_id = d.source_id",
        [],
    )?;
    Ok(())
}

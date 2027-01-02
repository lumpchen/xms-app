//! Side-by-side comparison of two Word documents using their indexed text.

use anyhow::anyhow;
use serde::Serialize;
use similar::{ChangeTag, TextDiff};
use tauri::State;

use crate::{with_lib, AppState, CmdResult};

#[derive(Serialize)]
pub struct DiffRow {
    /// equal | change | delete | insert
    pub kind: &'static str,
    pub left_no: Option<usize>,
    pub right_no: Option<usize>,
    pub left: Option<String>,
    pub right: Option<String>,
}

fn flush(
    rows: &mut Vec<DiffRow>,
    dels: &mut Vec<(Option<usize>, String)>,
    ins: &mut Vec<(Option<usize>, String)>,
) {
    let n = dels.len().max(ins.len());
    for i in 0..n {
        match (dels.get(i), ins.get(i)) {
            (Some((ln, lt)), Some((rn, rt))) => rows.push(DiffRow {
                kind: "change",
                left_no: *ln,
                right_no: *rn,
                left: Some(lt.clone()),
                right: Some(rt.clone()),
            }),
            (Some((ln, lt)), None) => rows.push(DiffRow {
                kind: "delete",
                left_no: *ln,
                right_no: None,
                left: Some(lt.clone()),
                right: None,
            }),
            (None, Some((rn, rt))) => rows.push(DiffRow {
                kind: "insert",
                left_no: None,
                right_no: *rn,
                left: None,
                right: Some(rt.clone()),
            }),
            (None, None) => {}
        }
    }
    dels.clear();
    ins.clear();
}

fn diff_rows(left: &str, right: &str) -> Vec<DiffRow> {
    let left = left.replace("\r\n", "\n").replace('\r', "\n");
    let right = right.replace("\r\n", "\n").replace('\r', "\n");
    let diff = TextDiff::from_lines(&left, &right);
    let mut rows = Vec::new();
    let mut dels: Vec<(Option<usize>, String)> = Vec::new();
    let mut ins: Vec<(Option<usize>, String)> = Vec::new();
    for change in diff.iter_all_changes() {
        let text = change.value().trim_end_matches(&['\r', '\n'][..]).to_string();
        match change.tag() {
            ChangeTag::Equal => {
                flush(&mut rows, &mut dels, &mut ins);
                rows.push(DiffRow {
                    kind: "equal",
                    left_no: change.old_index().map(|i| i + 1),
                    right_no: change.new_index().map(|i| i + 1),
                    left: Some(text.clone()),
                    right: Some(text),
                });
            }
            ChangeTag::Delete => dels.push((change.old_index().map(|i| i + 1), text)),
            ChangeTag::Insert => ins.push((change.new_index().map(|i| i + 1), text)),
        }
    }
    flush(&mut rows, &mut dels, &mut ins);
    rows
}

#[tauri::command]
pub async fn compare_docx(state: State<'_, AppState>, a: i64, b: i64) -> CmdResult<Vec<DiffRow>> {
    with_lib(&state, move |l| {
        let da = l.get_document(a)?.ok_or_else(|| anyhow!("document {a} not found"))?;
        let db = l.get_document(b)?.ok_or_else(|| anyhow!("document {b} not found"))?;
        if da.ext != "docx" || db.ext != "docx" {
            return Err(anyhow!("only two .docx files can be compared"));
        }
        let left = l.get_content(a)?.unwrap_or_default().replace('\u{c}', "\n");
        let right = l.get_content(b)?.unwrap_or_default().replace('\u{c}', "\n");
        Ok(diff_rows(&left, &right))
    })
    .await
}

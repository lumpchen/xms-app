import { useEffect, useState } from "react";
import { t } from "../i18n";
import type { Source, Tag } from "../types";
import { normalizeTags } from "../tagUtils";

/** Edit the tags applied to every document in an existing source folder. */
export function FolderTags({ source, allTags, onApply }: { source: Source; allTags: Tag[]; onApply: (tags: string[]) => Promise<void> }) {
  const [tags, setTags] = useState<string[]>(() => [...source.tags]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const saved = source.tags.join("\n");
  useEffect(() => {
    setTags([...source.tags]);
  }, [saved]);

  const addTags = (raw: string) => {
    const added = normalizeTags(raw.split(/[,，]/));
    if (added.length) setTags((cur) => normalizeTags([...cur, ...added]));
    setInput("");
  };

  const pending = input.trim() ? normalizeTags(input.split(/[,，]/)) : [];
  const effective = normalizeTags([...tags, ...pending]);
  const changed = effective.join("\n") !== source.tags.join("\n");

  const apply = async () => {
    if (!changed) return;
    setBusy(true);
    try {
      await onApply(effective);
      setTags(effective);
      setInput("");
    } finally {
      setBusy(false);
    }
  };

  const revert = () => {
    setTags([...source.tags]);
    setInput("");
  };

  return (
    <div className="folder-tags">
      <h4>{t("文件夹标签")}</h4>
      <div className="tagbox">
        {tags.map((name) => (
          <span key={name} className="badge tag">
            {name}
            <button type="button" title={t("移除标签")} disabled={busy} onClick={() => setTags((cur) => cur.filter((n) => n !== name))}>×</button>
          </span>
        ))}
        <input
          type="text"
          list={`folder-tags-${source.id}`}
          value={input}
          disabled={busy}
          placeholder={t("输入标签，按回车添加")}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTags(input);
            }
          }}
          onBlur={() => input.trim() && addTags(input)}
        />
        <datalist id={`folder-tags-${source.id}`}>
          {allTags.filter((tg) => !tags.some((n) => n.toLowerCase() === tg.name.toLowerCase())).map((tg) => (
            <option key={tg.id} value={tg.name} />
          ))}
        </datalist>
      </div>
      <div className="type-actions">
        <button className="primary" disabled={!changed || busy} onClick={apply}>{t("应用标签")}</button>
        <button disabled={!changed || busy} onClick={revert}>{t("还原")}</button>
      </div>
    </div>
  );
}

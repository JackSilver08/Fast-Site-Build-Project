"use client";

import { useState } from "react";
import { usePuck } from "@puckeditor/core";

function InlineEditableInner({
  value,
  componentId,
  propName,
  multiline,
  className,
}: {
  value: string;
  componentId: string;
  propName: string;
  multiline?: boolean;
  className?: string;
}) {
  const { dispatch, getItemById, getSelectorForId } = usePuck();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function startEdit() {
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    const trimmed = draft;
    if (trimmed === value) return;
    const item = getItemById(componentId);
    const selector = getSelectorForId(componentId);
    if (!item || !selector) return;

    dispatch({
      type: "replace",
      destinationIndex: selector.index,
      destinationZone: selector.zone,
      data: {
        ...item,
        props: {
          ...item.props,
          [propName]: trimmed || value,
        },
      },
    });
  }

  if (editing) {
    if (multiline) {
      return (
        <textarea
          autoFocus
          rows={3}
          value={draft}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          className={`w-full rounded bg-white/95 px-2 py-1 text-slate-900 shadow-sm outline-2 outline-[#4f75ff] ${className ?? ""}`}
        />
      );
    }
    return (
      <input
        type="text"
        autoFocus
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        className={`inline-block min-w-[80px] rounded bg-white/95 px-2 py-0.5 text-slate-900 shadow-sm outline-2 outline-[#4f75ff] ${className ?? ""}`}
      />
    );
  }

  return (
    <span
      onDoubleClick={(e) => {
        e.stopPropagation();
        startEdit();
      }}
      title="Nhấp đúp để sửa chữ trực tiếp"
      className={`cursor-text rounded px-0.5 transition hover:outline-1 hover:outline-dashed hover:outline-[#4f75ff]/60 ${className ?? ""}`}
    >
      {value}
    </span>
  );
}

/**
 * Renders plain text in Preview/Export and double-click inline editor in Puck Edit Mode.
 */
export function InlineText({
  value,
  isEditing,
  componentId,
  propName,
  multiline,
  className,
}: {
  value: string;
  isEditing?: boolean;
  componentId?: string;
  propName: string;
  multiline?: boolean;
  className?: string;
}) {
  if (!isEditing || !componentId) {
    return <span className={className}>{value}</span>;
  }

  return (
    <InlineEditableInner
      value={value}
      componentId={componentId}
      propName={propName}
      multiline={multiline}
      className={className}
    />
  );
}

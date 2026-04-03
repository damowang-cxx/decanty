"use client";

import { useEffect, useMemo, useState } from "react";
import Placeholder from "@tiptap/extension-placeholder";
import type { JSONContent } from "@tiptap/react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { createRichTextDocForNode, extractPlainTextFromRichText, type JsonValue, type NodeModel } from "@decanty/core";
import { resolveMarkdownShortcut } from "@decanty/editor-runtime";
import { clsx } from "clsx";

function isCursorAtStart(editor: NonNullable<ReturnType<typeof useEditor>>) {
  const { empty, $from } = editor.state.selection;
  return empty && $from.parentOffset === 0;
}

function buildDocFromSelection(editor: NonNullable<ReturnType<typeof useEditor>>, node: NodeModel) {
  const { state } = editor;
  const beforeText = state.doc.textBetween(0, state.selection.from, "\n", "\n");
  const afterText = state.doc.textBetween(
    state.selection.to,
    state.doc.content.size,
    "\n",
    "\n",
  );
  const props =
    typeof node.props === "object" && node.props && !Array.isArray(node.props)
      ? node.props
      : undefined;

  return {
    before: createRichTextDocForNode(node.nodeType, beforeText, props),
    after: createRichTextDocForNode(node.nodeType, afterText, props),
  };
}

export function DocumentBlockEditor({
  node,
  content,
  committedContent,
  placeholder,
  autofocus,
  className,
  onDraftChange,
  onCommit,
  onSplit,
  onMergeAtStart,
  onIndent,
  onOutdent,
  onFocus,
  onUndo,
  onRedo,
  onSlashQuery,
  onMarkdownShortcut,
}: {
  node: NodeModel;
  content: JSONContent;
  committedContent: JSONContent;
  placeholder: string;
  autofocus?: boolean;
  className?: string;
  onDraftChange: (content: JSONContent) => void;
  onCommit: (content: JSONContent) => void;
  onSplit: (before: JSONContent, after: JSONContent) => void;
  onMergeAtStart: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onFocus: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSlashQuery: (query: string | null) => void;
  onMarkdownShortcut: (result: {
    nodeType: Exclude<NodeModel["nodeType"], "page">;
    nextText: string;
    props?: Record<string, JsonValue>;
  }) => void;
}) {
  const [revision, setRevision] = useState(0);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        history: false,
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        blockquote: false,
        codeBlock: node.nodeType === "code" ? undefined : false,
        bold: node.nodeType === "code" ? false : undefined,
        italic: node.nodeType === "code" ? false : undefined,
        strike: false,
        code: node.nodeType === "code" ? false : undefined,
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass: "is-editor-empty",
      }),
    ],
    [node.nodeType, placeholder],
  );

  const editor = useEditor({
    autofocus,
    content,
    extensions,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: className ?? "",
      },
      handleKeyDown: (_, event) => {
        if (!editor) {
          return false;
        }

        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();

          if (event.shiftKey) {
            onRedo();
          } else {
            onUndo();
          }

          return true;
        }

        if (event.key === "Tab") {
          event.preventDefault();
          if (event.shiftKey) {
            onOutdent();
          } else {
            onIndent();
          }
          return true;
        }

        if (
          event.key === "Enter" &&
          node.nodeType !== "code" &&
          !event.shiftKey &&
          !event.altKey &&
          !event.metaKey &&
          !event.ctrlKey
        ) {
          event.preventDefault();
          const { before, after } = buildDocFromSelection(editor, node);
          onSplit(before as JSONContent, after as JSONContent);
          return true;
        }

        if (event.key === "Backspace" && isCursorAtStart(editor)) {
          event.preventDefault();
          onMergeAtStart();
          return true;
        }

        if (
          event.key === " " &&
          node.nodeType !== "code" &&
          !event.altKey &&
          !event.metaKey &&
          !event.ctrlKey
        ) {
          const plainText = editor.getText({ blockSeparator: "\n" });
          const shortcut = resolveMarkdownShortcut(plainText);

          if (shortcut) {
            event.preventDefault();
            onMarkdownShortcut(shortcut.create(plainText));
            return true;
          }
        }

        return false;
      },
    },
    onBlur: ({ editor }) => {
      onCommit(editor.getJSON());
      onSlashQuery(null);
    },
    onFocus: () => {
      onFocus();
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      const plainText = editor.getText({ blockSeparator: "\n" });

      onDraftChange(json);
      setRevision((current) => current + 1);

      if (plainText.startsWith("/")) {
        onSlashQuery(plainText.slice(1));
      } else {
        onSlashQuery(null);
      }
    },
  });

  useEffect(() => {
    if (!editor) {
      return;
    }

    const nextSerialized = JSON.stringify(content);
    const currentSerialized = JSON.stringify(editor.getJSON());

    if (nextSerialized !== currentSerialized) {
      editor.commands.setContent(content, false);
    }
  }, [content, editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    const nextSerialized = JSON.stringify(editor.getJSON());
    const committedSerialized = JSON.stringify(committedContent);

    if (nextSerialized === committedSerialized) {
      return;
    }

    const timer = window.setTimeout(() => {
      onCommit(editor.getJSON());
    }, 450);

    return () => {
      window.clearTimeout(timer);
    };
  }, [committedContent, editor, onCommit, revision]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    if (autofocus) {
      editor.commands.focus("end");
    }
  }, [autofocus, editor]);

  if (!editor) {
    return (
      <div className={clsx("min-h-[28px] text-[15px] leading-7 text-[var(--color-muted)]", className)}>
        {extractPlainTextFromRichText(content)}
      </div>
    );
  }

  return <EditorContent editor={editor} />;
}

import type { JsonValue, NodeType } from "./domain";

export type RichTextMarkType = "bold" | "italic" | "code";

export interface RichTextMark {
  type: RichTextMarkType;
}

export interface RichTextNode {
  type: string;
  attrs?: Record<string, JsonValue>;
  content?: RichTextNode[];
  text?: string;
  marks?: RichTextMark[];
}

export interface RichTextDoc {
  type: "doc";
  content: RichTextNode[];
}

export const TEXT_BLOCK_NODE_TYPES = [
  "text",
  "heading",
  "bullet_list_item",
  "numbered_list_item",
  "todo",
  "quote",
  "code",
  "toggle",
] as const satisfies NodeType[];

export function isTextBlockNodeType(nodeType: NodeType) {
  return (TEXT_BLOCK_NODE_TYPES as readonly NodeType[]).includes(nodeType);
}

export function isRichTextDoc(value: unknown): value is RichTextDoc {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "type" in value &&
      (value as { type?: unknown }).type === "doc" &&
      "content" in value &&
      Array.isArray((value as { content?: unknown }).content),
  );
}

function textToInlineNodes(text: string): RichTextNode[] {
  const parts = text.split("\n");
  const nodes: RichTextNode[] = [];

  parts.forEach((part, index) => {
    if (part.length > 0) {
      nodes.push({
        type: "text",
        text: part,
      });
    }

    if (index < parts.length - 1) {
      nodes.push({
        type: "hardBreak",
      });
    }
  });

  return nodes;
}

function inlineNodesToText(content: RichTextNode[] | undefined): string {
  if (!content?.length) {
    return "";
  }

  let output = "";

  for (const child of content) {
    if (child.type === "text") {
      output += child.text ?? "";
      continue;
    }

    if (child.type === "hardBreak") {
      output += "\n";
      continue;
    }

    if (child.content?.length) {
      output += inlineNodesToText(child.content);
    }
  }

  return output;
}

export function createParagraphDoc(text = ""): RichTextDoc {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: textToInlineNodes(text),
      },
    ],
  };
}

export function createCodeBlockDoc(text = "", language = "text"): RichTextDoc {
  return {
    type: "doc",
    content: [
      {
        type: "codeBlock",
        attrs: {
          language,
        },
        content: textToInlineNodes(text),
      },
    ],
  };
}

export function createRichTextDocForNode(
  nodeType: NodeType,
  text = "",
  props?: Record<string, JsonValue>,
): JsonValue {
  if (nodeType === "code") {
    const language =
      props && typeof props.language === "string" ? props.language : "text";

    return createCodeBlockDoc(text, language) as unknown as JsonValue;
  }

  return createParagraphDoc(text) as unknown as JsonValue;
}

export function extractPlainTextFromRichText(doc: RichTextDoc | JsonValue): string {
  if (!isRichTextDoc(doc)) {
    return "";
  }

  return doc.content
    .map((node) => {
      if (node.type === "paragraph" || node.type === "codeBlock") {
        return inlineNodesToText(node.content);
      }

      if (node.type === "hardBreak") {
        return "\n";
      }

      return node.content?.length ? inlineNodesToText(node.content) : node.text ?? "";
    })
    .join("\n\n");
}

export function normalizeRichTextContent(
  nodeType: NodeType,
  content: JsonValue,
  props?: Record<string, JsonValue>,
): JsonValue {
  if (!isTextBlockNodeType(nodeType)) {
    return content;
  }

  if (isRichTextDoc(content)) {
    return content;
  }

  if (typeof content === "string") {
    return createRichTextDocForNode(nodeType, content, props);
  }

  if (content && typeof content === "object" && !Array.isArray(content)) {
    const text = typeof content.text === "string" ? content.text : "";
    return createRichTextDocForNode(nodeType, text, props);
  }

  return createRichTextDocForNode(nodeType, "", props);
}

export function cloneRichTextDoc(doc: RichTextDoc | JsonValue): RichTextDoc {
  if (isRichTextDoc(doc)) {
    return structuredClone(doc);
  }

  return createParagraphDoc("");
}

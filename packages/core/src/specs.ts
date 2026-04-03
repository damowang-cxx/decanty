import type {
  GraphPolicyMode,
  JsonValue,
  NodeCapabilities,
  NodeKind,
  NodeType,
  ViewType,
} from "./domain";
import { createCodeBlockDoc, createParagraphDoc } from "./rich-text";

export type EditorKind = "rich_text" | "plain_text" | "atomic" | "page_card";
export type ClipboardBehavior = "inline_text" | "block_tree" | "atomic";
export type SelectionBehavior = "text" | "block" | "atomic";

export interface ShortcutRuleDescriptor {
  kind: "markdown_shortcut" | "slash_menu";
  label: string;
}

export interface BlockSpec {
  nodeType: NodeType;
  nodeKind: NodeKind;
  label: string;
  description: string;
  supportsChildren: boolean;
  supportsTextContent: boolean;
  availableInSlashMenu: boolean;
  supportedViews: ViewType[];
  defaultGraphPolicy: GraphPolicyMode;
  defaultCapabilities: NodeCapabilities;
  editorKind: EditorKind;
  shortcutRules: ShortcutRuleDescriptor[];
  clipboardBehavior: ClipboardBehavior;
  selectionBehavior: SelectionBehavior;
  createContent: () => JsonValue;
  createProps: () => Record<string, JsonValue>;
}

export interface ViewSpec {
  viewType: ViewType;
  label: string;
  description: string;
}

const PAGE_CAPABILITIES: NodeCapabilities = {
  isNavigable: true,
  canHaveChildren: true,
  canOwnViews: true,
};

const BLOCK_CAPABILITIES: NodeCapabilities = {
  isNavigable: false,
  canHaveChildren: false,
  canOwnViews: false,
};

export const BLOCK_SPECS: BlockSpec[] = [
  {
    nodeType: "page",
    nodeKind: "page",
    label: "Page",
    description: "Navigable page node rendered as a page card in document view.",
    supportsChildren: true,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas", "graph"],
    defaultGraphPolicy: "promotable",
    defaultCapabilities: PAGE_CAPABILITIES,
    editorKind: "page_card",
    shortcutRules: [],
    clipboardBehavior: "block_tree",
    selectionBehavior: "block",
    createContent: () => ({}),
    createProps: () => ({}),
  },
  {
    nodeType: "text",
    nodeKind: "block",
    label: "Text",
    description: "Default plain text block.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({}),
  },
  {
    nodeType: "heading",
    nodeKind: "block",
    label: "Heading",
    description: "Section heading block.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({ level: 2 }),
  },
  {
    nodeType: "bullet_list_item",
    nodeKind: "block",
    label: "Bullet",
    description: "Bulleted list item.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({}),
  },
  {
    nodeType: "numbered_list_item",
    nodeKind: "block",
    label: "Numbered",
    description: "Numbered list item.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({}),
  },
  {
    nodeType: "todo",
    nodeKind: "block",
    label: "Todo",
    description: "Checkbox todo item.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({ checked: false }),
  },
  {
    nodeType: "quote",
    nodeKind: "block",
    label: "Quote",
    description: "Quoted text block.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({}),
  },
  {
    nodeType: "divider",
    nodeKind: "block",
    label: "Divider",
    description: "Visual section break.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [{ kind: "slash_menu", label: "Slash menu" }],
    clipboardBehavior: "block_tree",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({}),
  },
  {
    nodeType: "code",
    nodeKind: "block",
    label: "Code",
    description: "Monospace code block.",
    supportsChildren: false,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "plain_text",
    shortcutRules: [{ kind: "slash_menu", label: "Slash menu" }],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createCodeBlockDoc("", "text") as unknown as JsonValue,
    createProps: () => ({ language: "text" }),
  },
  {
    nodeType: "toggle",
    nodeKind: "block",
    label: "Toggle",
    description: "Collapsible block that can own children.",
    supportsChildren: true,
    supportsTextContent: true,
    availableInSlashMenu: true,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "hidden",
    defaultCapabilities: {
      ...BLOCK_CAPABILITIES,
      canHaveChildren: true,
    },
    editorKind: "rich_text",
    shortcutRules: [
      { kind: "slash_menu", label: "Slash menu" },
      { kind: "markdown_shortcut", label: "Markdown shortcuts" },
    ],
    clipboardBehavior: "inline_text",
    selectionBehavior: "text",
    createContent: () => createParagraphDoc("") as unknown as JsonValue,
    createProps: () => ({ collapsed: false }),
  },
  {
    nodeType: "database",
    nodeKind: "block",
    label: "Database",
    description: "Collection-backed functional block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "map",
    nodeKind: "block",
    label: "Map",
    description: "Map functional block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "planner",
    nodeKind: "block",
    label: "Planner",
    description: "Planner functional block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "flight",
    nodeKind: "block",
    label: "Flight",
    description: "Flight functional block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "mail_snippet",
    nodeKind: "block",
    label: "Mail Snippet",
    description: "Mail summary block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "whiteboard",
    nodeKind: "block",
    label: "Whiteboard",
    description: "Whiteboard block placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "promotable",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
  {
    nodeType: "graph_embed",
    nodeKind: "block",
    label: "Graph Embed",
    description: "Embedded page graph preview placeholder.",
    supportsChildren: false,
    supportsTextContent: false,
    availableInSlashMenu: false,
    supportedViews: ["document", "canvas"],
    defaultGraphPolicy: "aggregate_to_parent",
    defaultCapabilities: BLOCK_CAPABILITIES,
    editorKind: "atomic",
    shortcutRules: [],
    clipboardBehavior: "atomic",
    selectionBehavior: "atomic",
    createContent: () => ({}),
    createProps: () => ({ placeholder: true }),
  },
];

export const VIEW_SPECS: ViewSpec[] = [
  {
    viewType: "document",
    label: "Document",
    description: "Tree-structured page content editing.",
  },
  {
    viewType: "canvas",
    label: "Canvas",
    description: "2D layout projection placeholder for future phases.",
  },
  {
    viewType: "graph",
    label: "Graph",
    description: "Page-only graph projection placeholder for future phases.",
  },
];

const blockSpecByType = new Map(BLOCK_SPECS.map((spec) => [spec.nodeType, spec]));
const viewSpecByType = new Map(VIEW_SPECS.map((spec) => [spec.viewType, spec]));

export function getBlockSpec(nodeType: NodeType): BlockSpec {
  const spec = blockSpecByType.get(nodeType);

  if (!spec) {
    throw new Error(`Unknown node type: ${nodeType}`);
  }

  return spec;
}

export function getViewSpec(viewType: ViewType): ViewSpec {
  const spec = viewSpecByType.get(viewType);

  if (!spec) {
    throw new Error(`Unknown view type: ${viewType}`);
  }

  return spec;
}

export function getSlashMenuSpecs(): BlockSpec[] {
  return BLOCK_SPECS.filter((spec) => spec.availableInSlashMenu);
}

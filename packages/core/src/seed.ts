import type { PageMeta, ViewModel, WorkspaceModel, WorkspaceSnapshot } from "./domain";
import { createEntityId, slugify } from "./ids";
import { createRichTextDocForNode } from "./rich-text";
import { getBlockSpec } from "./specs";
import type { NodeModel, PageSubtype, ViewType } from "./domain";

function createCanvasLayout(order: number) {
  return {
    x: 64,
    y: order * 84,
    w: 320,
    h: 64,
    z: order,
  };
}

function createNode(params: {
  id?: string;
  workspaceId: string;
  parentId: string | null;
  nodeType: Parameters<typeof getBlockSpec>[0];
  title?: string | null;
  order: number;
  content?: NodeModel["content"];
  props?: NodeModel["props"];
}) {
  const spec = getBlockSpec(params.nodeType);
  const now = new Date().toISOString();

  return {
    id: params.id ?? createEntityId(spec.nodeKind),
    workspaceId: params.workspaceId,
    parentId: params.parentId,
    nodeKind: spec.nodeKind,
    nodeType: params.nodeType,
    title: params.title ?? null,
    content: params.content ?? spec.createContent(),
    props: params.props ?? spec.createProps(),
    layout: {
      document: {
        order: params.order,
        collapsed: false,
      },
      canvas: createCanvasLayout(params.order),
    },
    capabilities: spec.defaultCapabilities,
    graphPolicy: {
      mode: spec.defaultGraphPolicy,
    },
    version: 1,
    createdAt: now,
    updatedAt: now,
  } satisfies NodeModel;
}

function createViews(workspaceId: string, pageId: string): ViewModel[] {
  const now = new Date().toISOString();

  return (["document", "canvas", "graph"] as ViewType[]).map((viewType) => ({
    id: `${pageId}_${viewType}`,
    workspaceId,
    ownerNodeId: pageId,
    viewType,
    source: {
      type: "page_scope",
      ref: {
        pageNodeId: pageId,
      },
    },
    config: {},
    state: {},
    createdAt: now,
    updatedAt: now,
  }));
}

function createPageMeta(params: {
  workspaceId: string;
  nodeId: string;
  title: string;
  parentNavigationId: string | null;
  subtype?: PageSubtype;
}): PageMeta {
  return {
    nodeId: params.nodeId,
    workspaceId: params.workspaceId,
    slug: slugify(params.title),
    icon: null,
    cover: null,
    defaultViewId: `${params.nodeId}_document`,
    pageSubtype: params.subtype ?? "note",
    navigationParentId: params.parentNavigationId,
    publicationStatus: "private",
  };
}

export function createSeedWorkspaceSnapshot(): WorkspaceSnapshot {
  const workspaceId = "workspace_main";
  const homePageId = "page_home";
  const travelPageId = "page_japan_trip";
  const llmPageId = "page_llm_learning";
  const workspace: WorkspaceModel = {
    id: workspaceId,
    name: "Decanty Workspace",
    rootPageId: homePageId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const homePage = createNode({
    id: homePageId,
    workspaceId,
    parentId: null,
    nodeType: "page",
    title: "Home",
    order: 0,
  });
  const homeHeading = createNode({
    workspaceId,
    parentId: homePageId,
    nodeType: "heading",
    order: 0,
    content: createRichTextDocForNode("heading", "Decanty Phase 1"),
    props: {
      level: 1,
    },
  });
  const homeText = createNode({
    workspaceId,
    parentId: homePageId,
    nodeType: "text",
    order: 1,
    content: createRichTextDocForNode(
      "text",
      "Page is a special node. Document view is live, canvas and graph are scaffolded for later phases.",
    ),
  });
  const homeTodo = createNode({
    workspaceId,
    parentId: homePageId,
    nodeType: "todo",
    order: 2,
    content: createRichTextDocForNode(
      "todo",
      "Wire database, map, and planner blocks in Phase 2 and Phase 3.",
    ),
    props: {
      checked: false,
    },
  });
  const homeToggle = createNode({
    workspaceId,
    parentId: homePageId,
    nodeType: "toggle",
    order: 3,
    content: createRichTextDocForNode("toggle", "Next capability placeholders"),
    props: {
      collapsed: false,
    },
  });
  const toggleChild = createNode({
    workspaceId,
    parentId: homeToggle.id,
    nodeType: "text",
    order: 0,
    content: createRichTextDocForNode(
      "text",
      "Functional block types are already registered and can render as placeholders when enabled.",
    ),
  });

  const travelPage = createNode({
    id: travelPageId,
    workspaceId,
    parentId: homePageId,
    nodeType: "page",
    title: "Japan Trip",
    order: 4,
  });
  const travelIntro = createNode({
    workspaceId,
    parentId: travelPageId,
    nodeType: "text",
    order: 0,
    content: createRichTextDocForNode(
      "text",
      "Travel page seed to validate page-as-node and child page rendering.",
    ),
  });

  const llmPage = createNode({
    id: llmPageId,
    workspaceId,
    parentId: homePageId,
    nodeType: "page",
    title: "LLM Learning",
    order: 5,
  });
  const llmIntro = createNode({
    workspaceId,
    parentId: llmPageId,
    nodeType: "bullet_list_item",
    order: 0,
    content: createRichTextDocForNode(
      "bullet_list_item",
      "Use the graph view later for page-level knowledge navigation only.",
    ),
  });

  const nodes = [
    homePage,
    homeHeading,
    homeText,
    homeTodo,
    homeToggle,
    toggleChild,
    travelPage,
    travelIntro,
    llmPage,
    llmIntro,
  ];

  const views = [
    ...createViews(workspaceId, homePageId),
    ...createViews(workspaceId, travelPageId),
    ...createViews(workspaceId, llmPageId),
  ];
  const pageMetas = [
    createPageMeta({
      workspaceId,
      nodeId: homePageId,
      title: "Home",
      parentNavigationId: null,
    }),
    createPageMeta({
      workspaceId,
      nodeId: travelPageId,
      title: "Japan Trip",
      parentNavigationId: homePageId,
      subtype: "trip",
    }),
    createPageMeta({
      workspaceId,
      nodeId: llmPageId,
      title: "LLM Learning",
      parentNavigationId: homePageId,
      subtype: "project",
    }),
  ];

  return {
    workspace,
    nodes: Object.fromEntries(nodes.map((node) => [node.id, node])),
    pageMetas: Object.fromEntries(pageMetas.map((meta) => [meta.nodeId, meta])),
    views: Object.fromEntries(views.map((view) => [view.id, view])),
  };
}

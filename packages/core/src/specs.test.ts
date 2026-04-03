import { describe, expect, it } from "vitest";
import { createSeedWorkspaceSnapshot, getBlockSpec, VIEW_SPECS } from "./index";

describe("@decanty/core", () => {
  it("keeps page as a special node and registers the three structural views", () => {
    expect(getBlockSpec("page").nodeKind).toBe("page");
    expect(VIEW_SPECS.map((spec) => spec.viewType)).toEqual(["document", "canvas", "graph"]);
  });

  it("seeds a workspace with page nodes, page metadata, and page views", () => {
    const snapshot = createSeedWorkspaceSnapshot();

    expect(snapshot.workspace.rootPageId).toBe("page_home");
    expect(snapshot.nodes.page_home.nodeKind).toBe("page");
    expect(snapshot.pageMetas.page_home.defaultViewId).toBe("page_home_document");
    expect(snapshot.views.page_home_graph.viewType).toBe("graph");
  });
});

import { describe, expect, it } from "vitest";
import {
  createRichTextDocForNode,
  createSeedWorkspaceSnapshot,
  extractPlainTextFromRichText,
} from "@decanty/core";
import { applyDocumentCommand } from "./commands";

describe("@decanty/editor-runtime", () => {
  it("creates a child page with page meta and all views", () => {
    const snapshot = createSeedWorkspaceSnapshot();
    const result = applyDocumentCommand(snapshot, {
      type: "page.create",
      input: {
        workspaceId: snapshot.workspace.id,
        title: "New child page",
        parentId: "page_home",
        navigationParentId: "page_home",
        afterId: "page_llm_learning",
      },
    });

    expect(result.focusNodeId).toBeTruthy();
    expect(result.focusNodeId && result.snapshot.nodes[result.focusNodeId].nodeKind).toBe("page");
    expect(result.focusNodeId && result.snapshot.pageMetas[result.focusNodeId].navigationParentId).toBe("page_home");
    expect(result.focusNodeId && result.snapshot.views[`${result.focusNodeId}_graph`].viewType).toBe("graph");
  });

  it("deletes a page subtree together with page meta and views", () => {
    const snapshot = createSeedWorkspaceSnapshot();
    const result = applyDocumentCommand(snapshot, {
      type: "node.delete",
      input: {
        nodeId: "page_japan_trip",
      },
    });

    expect(result.snapshot.nodes.page_japan_trip).toBeUndefined();
    expect(result.snapshot.pageMetas.page_japan_trip).toBeUndefined();
    expect(result.snapshot.views.page_japan_trip_document).toBeUndefined();
  });

  it("splits and merges rich text blocks through command reducers", () => {
    const snapshot = createSeedWorkspaceSnapshot();
    const sourceNodeId = Object.values(snapshot.nodes).find(
      (node) => node.parentId === "page_home" && node.nodeType === "text",
    )?.id;

    expect(sourceNodeId).toBeTruthy();

    const splitResult = applyDocumentCommand(snapshot, {
      type: "node.split",
      input: {
        workspaceId: snapshot.workspace.id,
        nodeId: sourceNodeId!,
        beforeContent: createRichTextDocForNode("text", "Alpha"),
        afterContent: createRichTextDocForNode("text", "Beta"),
      },
    });

    expect(extractPlainTextFromRichText(splitResult.snapshot.nodes[sourceNodeId!].content)).toBe(
      "Alpha",
    );
    expect(splitResult.focusNodeId).toBeTruthy();
    expect(
      splitResult.focusNodeId &&
        extractPlainTextFromRichText(splitResult.snapshot.nodes[splitResult.focusNodeId].content),
    ).toBe("Beta");

    const mergeResult = applyDocumentCommand(splitResult.snapshot, {
      type: "node.mergeWithPrevious",
      input: {
        nodeId: splitResult.focusNodeId!,
        previousNodeId: sourceNodeId!,
        mergedContent: createRichTextDocForNode("text", "AlphaBeta"),
      },
    });

    expect(mergeResult.snapshot.nodes[splitResult.focusNodeId!]).toBeUndefined();
    expect(extractPlainTextFromRichText(mergeResult.snapshot.nodes[sourceNodeId!].content)).toBe(
      "AlphaBeta",
    );
  });

  it("moves multiple sibling blocks as a stable group", () => {
    const snapshot = createSeedWorkspaceSnapshot();
    const homeChildren = Object.values(snapshot.nodes)
      .filter((node) => node.parentId === "page_home")
      .sort((left, right) => left.layout.document.order - right.layout.document.order);
    const moveIds = homeChildren
      .filter((node) => node.nodeType === "heading" || node.nodeType === "text")
      .map((node) => node.id);

    const result = applyDocumentCommand(snapshot, {
      type: "nodes.bulkMove",
      input: {
        nodeIds: moveIds,
        parentId: "page_home",
        index: homeChildren.length,
      },
    });
    const orderedTypes = Object.values(result.snapshot.nodes)
      .filter((node) => node.parentId === "page_home")
      .sort((left, right) => left.layout.document.order - right.layout.document.order)
      .map((node) => node.nodeType);

    expect(orderedTypes.slice(-2)).toEqual(["heading", "text"]);
  });
});

import { describe, expect, it } from "vitest";
import { createSeedWorkspaceSnapshot } from "@decanty/core";
import { applyDocumentCommand } from "./commands";
import { createClipboardPayload, resolveMarkdownShortcut } from "./session";

describe("@decanty/editor-runtime session helpers", () => {
  it("matches markdown shortcuts for block conversion", () => {
    expect(resolveMarkdownShortcut("#")?.create("#").nodeType).toBe("heading");
    expect(resolveMarkdownShortcut("[]")?.create("[]").nodeType).toBe("todo");
    expect(resolveMarkdownShortcut("```")?.create("```").nodeType).toBe("code");
  });

  it("preserves nested page metadata when copying and pasting page subtrees", () => {
    const seed = createSeedWorkspaceSnapshot();
    const childPageResult = applyDocumentCommand(seed, {
      type: "page.create",
      input: {
        workspaceId: seed.workspace.id,
        title: "Tokyo Day Plan",
        parentId: "page_japan_trip",
        navigationParentId: "page_japan_trip",
        afterId: null,
      },
    });
    const sourceSnapshot = childPageResult.snapshot;

    const payload = createClipboardPayload(sourceSnapshot, "page_home", [
      "page_japan_trip",
    ]);

    expect(payload.blocks[0]?.pageMetas.map((meta) => meta.nodeId)).toContain(
      childPageResult.focusNodeId,
    );

    const pasted = applyDocumentCommand(sourceSnapshot, {
      type: "nodes.insertClipboardPayload",
      input: {
        workspaceId: sourceSnapshot.workspace.id,
        anchorNodeId: "page_llm_learning",
        payload,
      },
    });

    const copiedTrip = Object.values(pasted.snapshot.nodes).find(
      (node) =>
        node.nodeKind === "page" &&
        node.title === "Japan Trip" &&
        node.id !== "page_japan_trip",
    );
    const copiedChild = Object.values(pasted.snapshot.nodes).find(
      (node) =>
        node.nodeKind === "page" &&
        node.title === "Tokyo Day Plan" &&
        node.id !== childPageResult.focusNodeId,
    );

    expect(copiedTrip?.parentId).toBe("page_home");
    expect(copiedChild?.parentId).toBe(copiedTrip?.id);
    expect(copiedChild && pasted.snapshot.pageMetas[copiedChild.id]?.navigationParentId).toBe(
      copiedTrip?.id,
    );
  });
});

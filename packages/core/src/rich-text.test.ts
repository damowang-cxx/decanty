import { describe, expect, it } from "vitest";
import {
  extractPlainTextFromRichText,
  isRichTextDoc,
  normalizeRichTextContent,
} from "./rich-text";

describe("@decanty/core rich text", () => {
  it("migrates legacy text payloads into PM JSON docs", () => {
    const result = normalizeRichTextContent("text", { text: "Hello world" });

    expect(isRichTextDoc(result)).toBe(true);
    expect(extractPlainTextFromRichText(result)).toBe("Hello world");
  });

  it("creates code block docs for code nodes", () => {
    const result = normalizeRichTextContent("code", "const trip = true;", {
      language: "ts",
    });

    expect(isRichTextDoc(result)).toBe(true);
    expect(extractPlainTextFromRichText(result)).toBe("const trip = true;");
    expect(isRichTextDoc(result) && result.content[0]?.type).toBe("codeBlock");
  });
});

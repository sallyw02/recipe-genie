import { describe, expect, it } from "vitest";
import { cleanText, isRowId, likePattern, sourceLink, sourceLinkLabel, storableInt } from "./constants";

describe("isRowId", () => {
  it("accepts IDs Postgres can store", () => {
    expect(isRowId(1)).toBe(true);
    expect(isRowId(2147483647)).toBe(true);
  });

  it("rejects values that would make Postgres raise an error", () => {
    expect(isRowId(NaN)).toBe(false);
    expect(isRowId(1.5)).toBe(false);
    expect(isRowId(0)).toBe(false);
    expect(isRowId(2147483648)).toBe(false);
  });
});

describe("storableInt", () => {
  it("keeps numbers an INTEGER column can hold", () => {
    expect(storableInt(4)).toBe(4);
    expect(storableInt(null)).toBeNull();
  });

  it("turns numbers Postgres would reject into blanks", () => {
    expect(storableInt(3000000000)).toBeNull();
  });
});

describe("cleanText", () => {
  it("removes NUL characters and keeps everything else", () => {
    expect(cleanText("sa\0lt 盐")).toBe("salt 盐");
  });
});

describe("likePattern", () => {
  it("wraps the term so it matches anywhere", () => {
    expect(likePattern("egg")).toBe("%egg%");
  });

  it("matches a backslash literally on Postgres", () => {
    expect(likePattern("a\\b")).toBe("%a\\\\b%");
  });

  it("keeps % and _ as wildcards, as they were on SQLite", () => {
    expect(likePattern("5%_")).toBe("%5%_%");
  });

  it("removes NUL characters", () => {
    expect(likePattern("e\0gg")).toBe("%egg%");
  });
});

describe("sourceLink", () => {
  it("keeps web addresses", () => {
    expect(sourceLink(" http://xhslink.com/o/AbC123 ")).toBe("http://xhslink.com/o/AbC123");
    expect(sourceLink("https://www.example.com/pie")).toBe("https://www.example.com/pie");
  });

  it("drops anything that is not a web address", () => {
    expect(sourceLink("javascript:alert(1)")).toBe("");
    expect(sourceLink("")).toBe("");
    expect(sourceLink(null)).toBe("");
  });
});

describe("sourceLinkLabel", () => {
  it("names social sites and falls back to the recipe", () => {
    expect(sourceLinkLabel("rednote")).toBe("Open original on RedNote");
    expect(sourceLinkLabel("instagram")).toBe("Open original on Instagram");
    expect(sourceLinkLabel("web")).toBe("Open original recipe");
    expect(sourceLinkLabel("manual")).toBe("Open original recipe");
  });
});

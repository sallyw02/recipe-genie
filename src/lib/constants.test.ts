import { describe, expect, it } from "vitest";
import {
  cleanText,
  cuisineOf,
  cuisineToSave,
  isRowId,
  likePattern,
  siteBlocksImport,
  sourceLink,
  sourceTypeForLink,
  storableInt,
} from "./constants";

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


describe("sourceTypeForLink", () => {
  it("follows the link while Source is the default or was guessed", () => {
    expect(sourceTypeForLink("manual", "", "http://xhslink.com/o/AbC123")).toBe("rednote");
    expect(sourceTypeForLink("web", "https://www.example.com/a", "http://xhslink.com/o/AbC123")).toBe("rednote");
  });

  it("keeps a Source picked by hand", () => {
    expect(sourceTypeForLink("pdf", "", "https://www.example.com/pie")).toBe("pdf");
  });

  it("ignores a link that is only partly typed", () => {
    expect(sourceTypeForLink("rednote", "http://xhslink.com/o/AbC123", "h")).toBe("rednote");
  });
});

describe("cuisineOf", () => {
  it("finds a listed cuisine whatever its case or spacing", () => {
    expect(cuisineOf("italian")).toBe("Italian");
    expect(cuisineOf("  middle EASTERN ")).toBe("Middle Eastern");
    expect(cuisineOf("Other")).toBe("Other");
  });

  it("returns blank for anything not on the list", () => {
    expect(cuisineOf("Sichuan")).toBe("");
    expect(cuisineOf("")).toBe("");
  });
});

describe("cuisineToSave", () => {
  it("files anything off the list under Other and keeps blanks blank", () => {
    expect(cuisineToSave("thai")).toBe("Thai");
    expect(cuisineToSave("Asian")).toBe("Other");
    expect(cuisineToSave("  ")).toBe("");
  });
});

describe("siteBlocksImport", () => {
  it("flags RedNote and Instagram links", () => {
    expect(siteBlocksImport("http://xhslink.com/o/AbC123")).toBe(true);
    expect(siteBlocksImport("https://www.instagram.com/p/abc/")).toBe(true);
  });

  it("lets recipe sites and half-typed links through", () => {
    expect(siteBlocksImport("https://www.example.com/banana-bread")).toBe(false);
    expect(siteBlocksImport("xhs")).toBe(false);
  });
});

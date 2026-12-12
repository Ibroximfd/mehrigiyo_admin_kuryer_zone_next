import { describe, expect, it } from "vitest";

import {
  acceptBatchFiles,
  draggingFiles,
  MEDIA_BATCH_LIMIT,
  mediaBatchTitle,
  pastedFiles,
  planBatchSend,
} from "./media-batch";

const fileOf = (name: string, type: string, size = 1024) =>
  new File([new Uint8Array(size)], name, { type });

describe("planBatchSend — Telegram'dagidek to'plam", () => {
  it("tartib saqlanadi, izoh faqat OXIRGISIDA, davomiylik o'z faylida", () => {
    const a = fileOf("a.jpg", "image/jpeg");
    const b = fileOf("b.mp4", "video/mp4");
    const c = fileOf("c.png", "image/png");
    const plan = planBatchSend(
      [
        { file: a, duration: null },
        { file: b, duration: 12 },
        { file: c, duration: null },
      ],
      "  bugungi yuklar  ",
    );
    expect(plan).toEqual([
      { file: a, duration: null, text: "" },
      { file: b, duration: 12, text: "" },
      { file: c, duration: null, text: "bugungi yuklar" },
    ]);
  });

  it("bitta fayl — izoh o'zida; izohsiz — matn bo'sh", () => {
    const a = fileOf("a.jpg", "image/jpeg");
    expect(planBatchSend([{ file: a, duration: null }], "salom")[0]?.text).toBe("salom");
    expect(planBatchSend([{ file: a, duration: null }], "   ")[0]?.text).toBe("");
  });
});

describe("acceptBatchFiles — chegara va rad etish", () => {
  it("bo'sh va juda katta fayl rad etiladi, sababi bilan", () => {
    const empty = new File([], "bo'sh.txt", { type: "text/plain" });
    const big = fileOf("katta.jpg", "image/jpeg", 11 * 1024 * 1024);
    const ok = fileOf("ok.jpg", "image/jpeg");
    const result = acceptBatchFiles(0, [empty, big, ok]);
    expect(result.accepted).toEqual([ok]);
    expect(result.rejected).toHaveLength(2);
    expect(result.overflow).toBe(0);
  });

  it(`ko'pi bilan ${MEDIA_BATCH_LIMIT} ta — ortgani sanaladi, qo'shilmaydi`, () => {
    const files = Array.from({ length: 4 }, (_, index) => fileOf(`r${index}.jpg`, "image/jpeg"));
    const result = acceptBatchFiles(MEDIA_BATCH_LIMIT - 2, files);
    expect(result.accepted).toEqual(files.slice(0, 2));
    expect(result.overflow).toBe(2);
  });
});

describe("mediaBatchTitle", () => {
  it("tarkibga qarab", () => {
    expect(mediaBatchTitle(["image"])).toBe("Rasm");
    expect(mediaBatchTitle(["image", "image", "image"])).toBe("3 ta rasm");
    expect(mediaBatchTitle(["video"])).toBe("Video");
    expect(mediaBatchTitle(["video", "video"])).toBe("2 ta video");
    expect(mediaBatchTitle(["image", "video"])).toBe("2 ta media");
    expect(mediaBatchTitle(["file"])).toBe("Fayl");
    expect(mediaBatchTitle(["image", "file"])).toBe("2 ta fayl");
  });
});

describe("pastedFiles — Ctrl+V", () => {
  const clipboard = (files: File[], text = "") => ({
    files: files as unknown as FileList,
    getData: (type: string) => (type === "text/plain" ? text : ""),
  });

  it("nusxalangan rasm — fayl bo'lib olinadi", () => {
    const shot = fileOf("image.png", "image/png");
    expect(pastedFiles(clipboard([shot]))).toEqual([shot]);
  });

  it("oddiy matn yoki matn bilan kelgan rasm (Word) — matn qo'yiladi", () => {
    expect(pastedFiles(clipboard([]))).toEqual([]);
    expect(pastedFiles(clipboard([fileOf("image.png", "image/png")], "Hisobot matni"))).toEqual([]);
  });

  it("Finder'dan nusxa: matn — fayl nomlari, demak fayl", () => {
    const doc = fileOf("hisobot.pdf", "application/pdf");
    expect(pastedFiles(clipboard([doc], "hisobot.pdf"))).toEqual([doc]);
  });

  it("bufer yo'q — bo'sh", () => {
    expect(pastedFiles(null)).toEqual([]);
  });

  it("skrinshot faqat `items` da kelsa ham olinadi (Win+Shift+S, PrtScn)", () => {
    const shot = fileOf("image.png", "image/png");
    const items = [
      { kind: "string", getAsFile: () => null },
      { kind: "file", getAsFile: () => shot },
    ] as unknown as DataTransferItemList;
    expect(pastedFiles({ ...clipboard([]), items })).toEqual([shot]);
  });
});

describe("draggingFiles", () => {
  it("faqat fayl sudralganda", () => {
    expect(draggingFiles(["Files"])).toBe(true);
    expect(draggingFiles(["text/plain", "text/uri-list"])).toBe(false);
    expect(draggingFiles(null)).toBe(false);
  });
});

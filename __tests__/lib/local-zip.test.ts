// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createLocalZip, openLocalZip, readLocalZipEntry, zipDownloadName } from "@/lib/data-tools/zip";

describe("local ZIP", () => {
  it("preserves duplicate file contents using unique names", async () => {
    const zipped = await createLocalZip([new File(["primeiro"], "a.txt"), new File(["segundo"], "a.txt")]);
    const entries = await openLocalZip(new File([zipped], "arquivos.zip"));
    expect(entries.map((entry) => entry.name)).toEqual(["a.txt", "a-2.txt"]);
    expect(await (await readLocalZipEntry(entries[1])).text()).toBe("segundo");
    expect(zipDownloadName("subpasta\\arquivo.txt")).toBe("arquivo.txt");
  });
});

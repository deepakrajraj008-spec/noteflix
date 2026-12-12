// Approves uploads. The file goes straight from the browser to Upstash Blob.
import { BlobError, uniquePath, uploadHandler } from "@upstash/blob";
import { isAdmin } from "./_auth.js";

export const { GET, POST } = uploadHandler({
  constraints: { maxSize: "50mb", contentTypes: ["application/pdf", "image/*"] },
  onBeforeUpload: async ({ request, file }) => {
    if (!(await isAdmin(request))) throw new BlobError("unauthorized");
    return { path: uniquePath(`notes/${file.name}`) };
  },
});

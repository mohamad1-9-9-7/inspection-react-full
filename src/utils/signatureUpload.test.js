// Drawn signatures are uploaded at save time; the record never keeps base64.
import { persistSignature, signatureFile } from "./signatureUpload";
import { uploadImage } from "./imageUpload";

jest.mock("./imageUpload", () => ({
  isDataUri: (v) => typeof v === "string" && /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)?;base64,/i.test(v),
  uploadImage: jest.fn(),
}));

const BYTES = "\x89PNG\r\n\x1a\n-signature-";
const PNG = `data:image/png;base64,${btoa(BYTES)}`;
const HOSTED = "https://res.cloudinary.com/demo/image/upload/sig.png";

beforeEach(() => {
  jest.clearAllMocks();
  uploadImage.mockResolvedValue(HOSTED);
});

test("signatureFile turns the drawn PNG into a File of the same size", () => {
  const file = signatureFile(PNG);
  expect(file).toBeInstanceOf(File);
  expect(file.type).toBe("image/png");
  expect(file.name).toBe("signature.png");
  expect(file.size).toBe(BYTES.length);
});

test("a drawn signature is uploaded and the hosted URL is what gets stored", async () => {
  const url = await persistSignature(PNG, "ccp_signature");
  expect(url).toBe(HOSTED);
  expect(uploadImage).toHaveBeenCalledTimes(1);
  const [file, purpose] = uploadImage.mock.calls[0];
  expect(file).toBeInstanceOf(File);
  expect(purpose).toBe("ccp_signature");
});

test("an already hosted URL or an empty value is kept as it is, with no upload", async () => {
  expect(await persistSignature(HOSTED, "ccp_signature")).toBe(HOSTED);
  expect(await persistSignature("", "ccp_signature")).toBe("");
  expect(await persistSignature(undefined, "ccp_signature")).toBe("");
  expect(uploadImage).not.toHaveBeenCalled();
});

test("a failed upload is reported to the caller instead of saving base64", async () => {
  uploadImage.mockRejectedValue(new Error("Upload failed (HTTP 500)"));
  await expect(persistSignature(PNG, "ccp_signature")).rejects.toThrow("Upload failed");
});

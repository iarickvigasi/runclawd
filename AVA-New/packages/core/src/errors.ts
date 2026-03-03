export class EpubError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "EpubError";
    this.code = code;
  }
}

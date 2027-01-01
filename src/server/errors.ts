/** An error whose message is safe and useful to show to the user. */
export class Oops extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const notFound = (what = "That") => new Oops(404, `${what} was not found.`, "not_found");

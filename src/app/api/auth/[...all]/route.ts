import { answer } from "@/server/api";
import { auth } from "@/server/auth";
/** `answer` checks that a change came from our own site before the library sees it. */
const handle = (req: Request) => answer(req, () => auth().handler(req));
export { handle as GET, handle as POST };

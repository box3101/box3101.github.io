// Adapted from morluto/rea @ 4acbc17e9058441e635265adefe10b968f2d8fe8 (MIT). See LICENSE.txt.
import { createHash } from "node:crypto";
export const sha256Hex = (data, encoding)=>(typeof data === "string" && encoding !== undefined ? createHash("sha256").update(data, encoding) : createHash("sha256").update(data)).digest("hex");

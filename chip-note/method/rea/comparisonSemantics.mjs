// Adapted from morluto/rea @ 4acbc17e9058441e635265adefe10b968f2d8fe8 (MIT). See LICENSE.txt.
import { serializeCanonicalValue } from "./canonicalDigest.mjs";
export const absenceClaimable = (coverage)=>coverage.status === "complete" && coverage.truncated !== true && (coverage.omitted_count === undefined || coverage.omitted_count === 0);
export const canonicalJson = (value, context = "Comparison")=>{
    const encoded = serializeCanonicalValue(value);
    if (encoded === undefined) throw new TypeError(`${context} could not canonicalize data`);
    return encoded;
};
export const sameJsonValue = (left, right)=>{
    const encoded = serializeCanonicalValue(left);
    return encoded !== undefined && encoded === serializeCanonicalValue(right);
};

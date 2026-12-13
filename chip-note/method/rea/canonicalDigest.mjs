// Adapted from morluto/rea @ 4acbc17e9058441e635265adefe10b968f2d8fe8 (MIT). See LICENSE.txt.
import { createHash } from "node:crypto";
import { sha256Hex } from "./sha256Hex.mjs";
export const digestCanonicalValue = (value, context = "Comparison")=>{
    if (typeof value === "number" && !Number.isFinite(value)) throw new CanonicalDigestError(Number.isNaN(value) ? "nan" : "infinity");
    if (value === null || typeof value !== "object") {
        const encoded = JSON.stringify(value);
        if (encoded === undefined) throw new TypeError(`${context} could not canonicalize data`);
        return sha256Hex(encoded);
    }
    const hash = createHash("sha256");
    let buffered = "";
    const flush = ()=>{
        if (buffered.length === 0) return;
        hash.update(buffered);
        buffered = "";
    };
    const emit = (part)=>{
        if (part.length >= 8192) {
            flush();
            hash.update(part);
            return;
        }
        buffered += part;
        if (buffered.length >= 8192) flush();
    };
    const encoded = emitCanonical(value, emit, new Set());
    if (!encoded) throw new TypeError(`${context} could not canonicalize data`);
    flush();
    return hash.digest("hex");
};
export const prefixedCanonicalId = (prefix, facts)=>`${prefix}_${digestCanonicalValue(facts)}`;
export const serializeCanonicalValue = (value)=>{
    let text = "";
    const encoded = emitCanonical(value, (part)=>{
        text += part;
    }, new Set());
    return encoded ? text : undefined;
};
export const canonicalJsonSerializer = (failureMessage)=>(value)=>{
        const text = serializeCanonicalValue(value);
        if (text === undefined) throw new TypeError(failureMessage);
        return text;
    };
export class CanonicalDigestError extends Error {
    code;
    _tag = "CanonicalDigestError";
    constructor(code){
        super({
            nan: "NaN is not allowed",
            infinity: "Infinity is not allowed",
            circular: "Circular reference detected"
        }[code]), this.code = code;
        this.name = "CanonicalDigestError";
    }
}
const emitCanonical = (value, emit, ancestors)=>{
    if (typeof value === "number" && !Number.isFinite(value)) throw new CanonicalDigestError(Number.isNaN(value) ? "nan" : "infinity");
    if (value === null || typeof value !== "object") {
        const encoded = JSON.stringify(value);
        if (encoded === undefined) return false;
        emit(encoded);
        return true;
    }
    if (ancestors.has(value)) throw new CanonicalDigestError("circular");
    ancestors.add(value);
    try {
        if ("toJSON" in value && typeof value.toJSON === "function") {
            const normalized = value.toJSON();
            return emitCanonical(normalized, emit, ancestors);
        }
        if (Array.isArray(value)) {
            emit("[");
            const length = value.length;
            for(let index = 0; index < length; index += 1){
                if (index > 0) emit(",");
                if (!(index in value)) continue;
                const item = value[index];
                emitCanonical(item === undefined || typeof item === "symbol" ? null : item, emit, ancestors);
            }
            emit("]");
        } else {
            emit("{");
            let first = true;
            const record = value;
            const keys = Object.keys(record);
            if (keys.length === 2) {
                if (keys[0] > keys[1]) {
                    const firstKey = keys[0];
                    keys[0] = keys[1];
                    keys[1] = firstKey;
                }
            } else if (keys.length > 2) {
                keys.sort();
            }
            for(let index = 0; index < keys.length; index += 1){
                const key = keys[index];
                if (record[key] === undefined || typeof record[key] === "symbol") continue;
                const item = record[key];
                if (!first) emit(",");
                first = false;
                emit(JSON.stringify(key));
                emit(":");
                if (!emitCanonical(item, emit, ancestors)) emit("undefined");
            }
            emit("}");
        }
        return true;
    } finally{
        ancestors.delete(value);
    }
};

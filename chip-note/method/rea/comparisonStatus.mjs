// Adapted from morluto/rea @ 4acbc17e9058441e635265adefe10b968f2d8fe8 (MIT). See LICENSE.txt.
export const comparisonStatusForRows = (rows)=>{
    if (rows.some(({ status })=>status === "changed")) return "changed";
    return rows.some(({ status })=>status === "unknown") ? "unknown" : "unchanged";
};

import * as fs from "fs/promises";
import * as path from "path";
/**
 * The config the user set explicitly, absolute (Vale runs from other directories).
 * Empty counts as unset: the .mcpb passes "" for a blank setting.
 */
export function configuredConfigPath() {
    const value = process.env.VALE_CONFIG_PATH?.trim();
    return value ? path.resolve(value) : undefined;
}
export class PathNotAllowedError extends Error {
}
/**
 * When VALE_ALLOWED_ROOTS is set (path-delimiter separated), rejects paths
 * outside those directories. Symlinks are resolved first so they can't be
 * used to escape. Unset means no restriction.
 */
export async function assertPathAllowed(target) {
    const roots = process.env.VALE_ALLOWED_ROOTS?.split(path.delimiter).filter(Boolean);
    if (!roots?.length)
        return;
    // Resolve the nearest existing ancestor so not-yet-existing paths still get checked
    let real = path.resolve(target);
    const tail = [];
    for (;;) {
        try {
            real = path.join(await fs.realpath(real), ...tail);
            break;
        }
        catch {
            const parent = path.dirname(real);
            if (parent === real)
                break;
            tail.unshift(path.basename(real));
            real = parent;
        }
    }
    for (const root of roots) {
        let realRoot;
        try {
            realRoot = await fs.realpath(path.resolve(root));
        }
        catch {
            continue;
        }
        const rel = path.relative(realRoot, real);
        // ".." alone or "../x" is outside; a folder merely named "..drafts" is inside
        if (rel === "" || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel)))
            return;
    }
    throw new PathNotAllowedError(`Access denied: ${target} is outside the directories allowed by VALE_ALLOWED_ROOTS`);
}
//# sourceMappingURL=config.js.map
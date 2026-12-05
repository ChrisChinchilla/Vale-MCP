/**
 * The config the user set explicitly, absolute (Vale runs from other directories).
 * Empty counts as unset: the .mcpb passes "" for a blank setting.
 */
export declare function configuredConfigPath(): string | undefined;
export declare class PathNotAllowedError extends Error {
}
/**
 * When VALE_ALLOWED_ROOTS is set (path-delimiter separated), rejects paths
 * outside those directories. Symlinks are resolved first so they can't be
 * used to escape. Unset means no restriction.
 */
export declare function assertPathAllowed(target: string): Promise<void>;
//# sourceMappingURL=config.d.ts.map
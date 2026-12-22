export interface Env {
  DB: D1Database
  /** Secrets set in Cloudflare; without all three every request is refused. */
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  OWNER_EMAIL?: string
  /** Set only in the git-ignored .dev.vars. */
  LOCAL_DEV_WITHOUT_ACCESS?: string
}

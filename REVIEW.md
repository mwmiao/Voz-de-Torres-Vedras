# Review instructions

The worst failure here is the site stating something the official source doesn't say. Always mark these Important:
- A displayed fact without its source link, or unverified data not labelled "Não verificado".
- Estimated, inferred or AI-written values presented as data; editorial text not labelled as such.
- Wording that accuses or rates people or could read as voting advice.
- Ingestion changes that drop, duplicate or re-date records in `data/snapshot`.

Every finding needs a file and line as evidence. When a bug pattern appears, list every place it occurs.
Skip `package-lock.json`, `data/snapshot/*` contents in data PRs, and anything `scripts/check.sh` or CI already checks.
Style issues are Nits, at most 5.

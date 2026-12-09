# Commit rules

- Commit messages and PR descriptions have no co-author trailers, session links or tool-generated footers.
- Every commit's author and committer is the identity in `git config user.name` / `user.email`.

# README rule

- Every change to what the app does, how it is run, tested or deployed, or where things live in the repo updates `README.md` in the same commit. A change isn't done until the README matches it.
- Never describe a feature in the README as working if it is blocked, dormant or unverified; say so plainly.

# Lab 11: Git and GitHub

**Objective:** create and manage a structured repository with Git and GitHub.

**Git** records the history of a project on the computer. **GitHub** keeps the repository online so that it can be shared.

| Word | Meaning |
|---|---|
| Commit | a saved version with a message |
| Branch | a separate line of work that does not affect `main` |
| Push / pull | send commits to GitHub / bring commits from GitHub |
| Pull request | a request to merge one branch into another |

## Task 1: Repository for all labs

This repository holds the lab work of the semester. The labs are in the folders `Lab1` to `Lab11`, and the main `README.md` lists them.

> 📷 **Screenshot 1 (repository page):** _add my own screenshot here_

## Practice: branch, push and merge

These are the steps from the lab manual, to be done by hand.

**1. Clone the repository and make a branch**

```bash
cd Desktop
git clone https://github.com/hasanwebpro/scd-labs.git
cd scd-labs
git checkout -b newBranch
```

**2. Add a text file and push it**

```bash
echo This is my practice file > practice.txt
git add practice.txt
git commit -m "Add practice file"
git push --set-upstream origin newBranch
```

`--set-upstream` is only needed for the first push of a new branch. After that, `git push` is enough.

> 📷 **Screenshot 2 (terminal after the push):** _add my own screenshot here_

**3. Make a file on GitHub and pull it**

On the GitHub website, open the `main` branch, choose **Add file > Create new file**, and commit it. Then run:

```bash
git checkout main
git pull origin main
```

The new file now appears on the computer. Always pull after changing branch, so that the work starts from the latest version.

> 📷 **Screenshot 3 (terminal after the pull):** _add my own screenshot here_

**4. Merge the branch**

On GitHub, open **Pull requests > New pull request**. Choose `main` as the base and `newBranch` as the compare branch. Create the pull request, then choose **Merge pull request** and **Confirm merge**.

> 📷 **Screenshot 4 (merged pull request):** _add my own screenshot here_

**5. Bring the merged work back**

```bash
git pull origin main
git log --oneline --graph
```

The log shows the branch joining `main`.

> 📷 **Screenshot 5 (git log):** _add my own screenshot here_

## Adding the screenshots

1. Use light mode: on GitHub, open **Settings > Appearance** and choose a light theme. In the VS Code terminal, press `Ctrl+K`, then `Ctrl+T`, and choose **Light Modern**.
2. Do each step yourself and take a screenshot of the terminal or the GitHub page (`Win+Shift+S`).
3. Save the pictures in a `screenshots` folder here, for example `screenshots/step1.png`.
4. Replace each 📷 line above with `![Step 1](screenshots/step1.png)`.

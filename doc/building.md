# Building
You can easily build the userscript yourself if you want!


## Requirements
- [Bun](https://bun.sh)

The build scripts in `tools/` run under Bun. The userscript and stylesheet alone (`rollup -c`) also build with Node, but the translation build needs Bun.

## Steps to building
- Clone the Repo
  ```sh
  git clone https://github.com/ergosteur/GoodTwitter2
  ```

- Change the directory to the repo folder
  ```sh
  cd GoodTwitter2
  ```

- Install all the packages
  ```sh
  bun install
  ```

- Build the userscript!
  ```sh
  bun run build
  ```

This should create 3 files in the `dist` directory.

For developing, the command `bun run build:js --watch` is very helpful. `CLAUDE.md` describes a dev loop that reloads your local build on every page load without reinstalling the script.

## Output files

### `goodtwitter2.user.js`
This is the main userscript. It contains all the logic to change the site!

### `goodtwitter2.style.css`
This is the stylesheet for GoodTwitter2. Here are all custom styling rules defined.

### `goodtwitter2.i18n.js`
This is the internationalization file which contains localized versions of the strings used throughout the custom interfaces (mainly the GT2 settings page).

## Installation
Just add the script manually to your userscript manager.

The script does not contain its own stylesheet and i18n file: its header points at the files of this fork's release with the same version (`releases/download/v<version>/`). In order to use a modified stylesheet & i18n file, you need to manually change the content of the external files loaded by the script manager.

Currently, this can only be done with Tampermonkey.

### Edit resources with Tampermonkey
- Navigate to the userscript.
- Change to the "Externals" tab.
- Click on "Edit" for the stylesheet and paste the content of the .css file.
- Repeat the previous step for the i18n file.

![](img/building/tm-edit-resources.png)

This only needs to be done if the contents of the files change, of course.

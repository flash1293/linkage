# Running the VS Code Extension

To develop and test the Linkage VS Code extension, you need to open the `vscode-extension` directory **directly** in VS Code, not the root `linkage` directory.

## Steps to Run

### Method 1: Open the Extension Directory

1. Open VS Code
2. File → Open Folder
3. Navigate to and select: `/Users/joereuter/Clones/linkage/vscode-extension`
4. Press `F5` to launch the extension in a new window

### Method 2: Use Command Line

```bash
cd /Users/joereuter/Clones/linkage/vscode-extension
code .
```

Then press `F5` to launch.

### Method 3: Use VS Code's Multi-root Workspace

Create a workspace file if you want to have both directories open:

```json
{
  "folders": [
    {
      "name": "Linkage Library",
      "path": ".."
    },
    {
      "name": "VS Code Extension",
      "path": "."
    }
  ]
}
```

Save this as `linkage.code-workspace` in the `vscode-extension` directory.

## Troubleshooting

**Error: "property `engines` is mandatory"**

This means VS Code is trying to load the wrong directory. The root `linkage` directory is a library, not a VS Code extension. Make sure you:
- Open the `vscode-extension` folder directly
- The folder you open contains `package.json` with `"engines": { "vscode": "^1.85.0" }`

## What Should Happen

When correctly launched:
1. A new VS Code window opens (titled "Extension Development Host")
2. The Linkage extension is loaded in that window
3. Any `.linkage.yaml` files in the workspace will be detected
4. Opening files that match your rules will show inline annotations

## Testing

1. In the Extension Development Host window, open a folder with code
2. Create a `test.linkage.yaml` file (use `example.linkage.yaml` as reference)
3. Open a TypeScript or JavaScript file
4. You should see inline annotations appear after matching code

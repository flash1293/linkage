Linkage the library is the cornerstone, but to make it useful it needs to be integrated into the IDE.

We want to do this for vscode. The linkage VS Code extension integrates in the following way:
* *.linkage.yaml files are automatically read at the root of the repository
* When a file is opened in the active editor, all rules are evaluated for the current file
* All hits are turned into annotations at the respective code positions
* The way the annotations are rendered depends on the renderer config, which can also live in the various linkage files


renders are configured like this:

```yaml
renderers:
  - name: Link to wiki
    template: [http://my.wiki.url/page/{prop.in.context}](Go to {prop.in.context})
    if: prop.in.context != ""
  - name: Grafana Tempo info
    type: tempo_grafana
    traceql: 'service="app" && route="/{context.path}"'
    host: "localhost:3200",
    if: context.path != ''
    backlink: "http://localhost:3001/explore?orgId=1&left=%7B%22datasource%22:%22P214B5B846CF3925F%22,%22queries%22:%5B%7B%22refId%22:%22A%22,%22datasource%22:%7B%22type%22:%22tempo%22,%22uid%22:%22P214B5B846CF3925F%22%7D,%22queryType%22:%22traceql%22,%22limit%22:20,%22query%22:%22${query}%22%7D%5D,%22range%22:%7B%22from%22:%22now-1h%22,%22to%22:%22now%22%7D%7D"
```

Ech renderer is of a "type" (the default type is just "text"). A renderer type corresponds to an implementation in the vscode extension. At the beginning, two should be supported, text and tempo_grafana. A renderer type gets the renderer config passed, with `{}` placeholders in all properties being filled in from the context object of the matched mapping, along with the context object itself. The renderer can then optionally do network calls etc, and then returns both the inline annotation that should be shown as well as the markdown that should be rendered in the hover popover.

This additional indirection allows the user to configure in a flexible way what to annotate how. The text renderer is the simplest one that just depends on the context object, but other renderers like tempo_grafana can show relevant data embedded right in the code.

The `if` property is a CEL expression that, if it returns a truthy value, means that the renderer should be triggered.
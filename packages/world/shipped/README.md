# Shipped world versions

The world versions brgv.io draws. Nothing is shipped yet.

Each world has a folder named by its id. Each shipped version is one file in it, with its still beside it:

```
shipped/<world>/v<N>.json    the version: the record, and the world's name and description
shipped/<world>/v<N>.png     its top-view still, which the picture check redraws and compares
```

`brgv world ship <world> <N>` writes them and opens a pull request, which Bhargav merges. A version here never
changes: its record stays in the format it shipped in, and is read through the conversion steps. The file's shape is
`Shipped` in `../src/shipped.ts`, and this package's tests hold every file here to it. `brgv check world` holds them to
the library and draws each still again on the Mac's GPU; brgv.io draws each world's newest version at
`/worlds/<world>`, a page nothing links to.

# The reading rooms

Search for **Hudson Park Library** or **Mulberry Street Library** and walk through the glass doors during opening hours.

- Press **G** or tap **Read** to browse. Pick a cover to start or resume. Reading is free.
- For the physical book, sit in an empty study chair with **E** before opening the collection. **R** or the **Desk** button lets you watch your character turn the pages. **R** switches back to the typeset text.
- Use **←** or **→**, **Page Up** or **Page Down**, the on-screen arrows, or swipe across the page. Press **C** for the contents, **+** and **−** for type size and **L** for night mode.
- On a controller, use the D-pad to choose a title, then confirm. In the book, left and right turn the pages and up and down select controls.
- **Esc** steps back. The close button exits directly. Bookmarks stay in this browser profile and follow the passage across changes of page size. Finishing a book marks it read. Open its contents to start over or jump to a different chapter.

## Text and rights

The library carries full English text editions from [Standard Ebooks](https://standardebooks.org/). The source EPUBs identify their texts as believed to be in the public domain in the United States. Standard Ebooks contributors dedicate their contributions under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [publisher’s rights note](https://standardebooks.org/about/standard-ebooks-and-the-public-domain) explains the territorial limitation. Check the source works in each intended distribution territory before an international release.

| File key | Edition |
| --- | --- |
| `washington` | [Washington Square](https://standardebooks.org/ebooks/henry-james/washington-square) |
| `gatsby` | [The Great Gatsby](https://standardebooks.org/ebooks/f-scott-fitzgerald/the-great-gatsby) |
| `innocence` | [The Age of Innocence](https://standardebooks.org/ebooks/edith-wharton/the-age-of-innocence) |
| `time` | [The Time Machine](https://standardebooks.org/ebooks/h-g-wells/the-time-machine) |
| `alice` | [Alice’s Adventures in Wonderland](https://standardebooks.org/ebooks/lewis-carroll/alices-adventures-in-wonderland/john-tenniel) |
| `jekyll` | [The Strange Case of Dr. Jekyll and Mr. Hyde](https://standardebooks.org/ebooks/robert-louis-stevenson/the-strange-case-of-dr-jekyll-and-mr-hyde) |
| `holmes` | [The Adventures of Sherlock Holmes](https://standardebooks.org/ebooks/arthur-conan-doyle/the-adventures-of-sherlock-holmes) |
| `douglass` | [Narrative of the Life of Frederick Douglass](https://standardebooks.org/ebooks/frederick-douglass/narrative-of-the-life-of-frederick-douglass) |

## Rebuilding the texts

1. Download the standard EPUB from each edition above. Put the files together in a directory outside `dist`. Keep the standard underscore-separated downloads or use the file key followed by `.epub`.
2. From `game`, run `python3 scripts/build-library.py /path/to/editions`.
3. Run `node --test tests/library-editions.test.js`. Review any changes to [the catalog](../dist/assets/library/catalog.json), especially source IDs, revision dates, rights, chapter counts and SHA-256 hashes. Upstream editions can change.

The converter follows each EPUB spine. It retains the original narrative, introductory material, letters, dedications, verse and notes. It normalizes whitespace, flattens inline styling and omits the edition packaging, illustrations and their index. The source archives, publisher’s artwork and logo aren’t bundled. The client reads local JSON. No EPUB markup is executed and reading progress stays on the device.

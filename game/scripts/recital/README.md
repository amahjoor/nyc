# Theatre music sources

The game ships two public-domain piano scores from the Mutopia Project.

* [Ludwig van Beethoven, Für Elise, WoO 59](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931&lang=en), transcribed by Stelios Samelis from the Breitkopf & Härtel edition of 1888. [Source MIDI](https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.mid) in `elise.mid`. The two repeats and the order of the alternative endings follow the [LilyPond source](https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.ly).
* [Johann Sebastian Bach, Prelude in C major, BWV 846](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5), transcribed by Tobias Erbsland. [Source MIDI](https://www.mutopiaproject.org/ftp/BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.mid) in `bach.mid`.

Run `node scripts/recital/build.mjs` in `game/` to regenerate the two performances. Add `--check` to verify the checked-in result. The game adds its own phrasing, dynamics, articulation, sustain and fingering to the pitches in each staff. The input files have different track orders. Use the staff names when changing an edition.

The sources and build scripts stay outside the runtime directory. The generated file contains strike and lift times in milliseconds, MIDI pitches, finger numbers, velocity and damper times. The thumb is finger 1 in both hands.

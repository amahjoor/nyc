# Playground basketball

Search for Grand Canal Court or Holcombe Rucker Park. Walk onto the paint and press **E** to start a game. Hold **Space** to gather, then release at the green mark on the arc beside the shooter. The tick shifts with distance. The brief feedback describes timing. A defender can still contest the shot. **V** cycles through the camera views.

## Lines, boards and rules

The client and the lobby share the geometry in `basketball.js`. Markings, AI, checking the ball, rebounds, scoring, bank shots, posts and the actual goal use the same court coordinates. The rules are half-court pickup to 11 with ones and twos, a 12-second possession clock and a change of possession requiring a clear beyond the arc.

The mapped footprint determines what fits. The source does not tell us the count or exact make of every hoop. Of 1,154 basketball locations, 195 are under 18 metres long. These get a single hoop and use the entire surface for pickup. Longer courts get two hoops and play on one half. On narrow surfaces the circular arc meets short straight corner lines. A park with room for a competition layout gets a wider key, longer arc and framed clear board.

The 10-foot rim, 18-inch opening, board, shooting square and free throw distance follow the [basketball equipment and line specifications](https://official.nba.com/rule-no-1-court-dimensions-equipment/). The smaller court proportions take cues from the [NFHS court diagram](https://assets.nfhs.org/umbraco/media/7213108/basketball-court-diagram.pdf). The [Rucker refurbishment](https://nbpa.com/rucker) informed the larger goals. Paint colors, the bridge emblem, bench and backstops are original interpretations.

## Checks

- Compare both sides of the line, including the straight corners. Try a layup off the board and look for contact or a moving net.
- Check that the sidelines are open and both end screens stop movement. Walk away and back after a terrain update.
- A shooter on the check should have an outlet on either wing. Try releasing in the middle of the window and again too early and too late.

## Who has next

There are seven to ten regulars per court. Six play while the others relax on the sideline. Each human joining a game takes one place, so three friends play alongside three of those six. The other three move to the sideline. A regular can take their spot back when a friend leaves.

A player on the street within 45 metres watches the nearest active online game without joining. The server shares the same ball, clock and roster with those spectators. The street already draws the people playing online, so only the local regulars have to be added. An interrupted feed returns to practice after 800 ms. Practice before anyone joins is local to each client.

# Parking in Manhattan

Open the map, type one of these destinations and use **Spawn** to start on foot. The garage sign shows the active business name, which may change with the naming mode. The map shortcuts work in either mode.

| Map search | Entrance | In-game layout |
| --- | --- | --- |
| Battery Parking Garage | 70 Greenwich Street | Eight levels of self parking with ramps |
| Wooster Parking Garage | 349 Canal Street | Four levels, attendant and car lift |
| Thompson Parking Garage | 221 Thompson Street | Three levels, attendant and car lift |
| Elizabeth Parking Garage | 44 Elizabeth Street | Two levels, attendant and car lift |
| Lafayette Parking Garage | 403 Lafayette Street | Three levels, attendant and car lift |

## Try a round trip

1. Ease through the open entrance. The machine prints a ticket against your plate when the rear of the vehicle clears the arm.
2. For valet service, stop just inside the barrier and press **E**. Choose **Hand over keys**. Move to the pedestrian side and let the attendant drive. There is one active handoff per garage. Leave the elevator clear.
3. Return to the reader on foot and press **E** to see the bill and request your vehicle. You can request it while the attendant is still parking. The exit clock starts when you get your keys back. Walk to the car and press **F**.
4. To park yourself, keep driving. At Battery use the ramp and loop back along the aisle for the next climb. At a lift, drive fully onto the platform, stop, press **E** and choose a floor. Reverse off. Park in a vacant bay with **F** and call the lift on foot to get back to street level.
5. Pay at the exit reader with **E** if you parked yourself. The opening arm gives you 20 city minutes to leave. A broken arm or an unpaid exit can trigger a report. The signs and the machine use the same in-game rate bands, based on [DOT's municipal examples](https://www.nyc.gov/html/dot/html/motorist/parkinglist.shtml).

## What is measured

The build script joins [NYC's business licence records](https://data.cityofnewyork.us/Business/Legally-Operating-Businesses/w7w3-xahh/about_data) to city addresses. This snapshot has 1,620 matches. The entrance notices show licensed vehicle and bicycle capacity for the whole property, where available. The sign layout draws on [DCWP's garage guidance](https://www.nyc.gov/site/dca/consumers/shopping-services-garages-parking-lot.page).

Building storeys come from [PLUTO](https://data.cityofnewyork.us/City-Government/Primary-Land-Use-Tax-Lot-Output-PLUTO-/64uk-42ks/about_data) on single-building parcels in the [G1 garage class](https://www.nyc.gov/assets/finance/jump/hlpbldgcode.html). That gives 109 multistory matches. Battery has a separate [eight-level description](https://www.rfpdb.com/process/download/name/Security-Guard-Services-at-the-Battery-Parking-Garage.pdf#page=14) and [self-parking listing](https://www.parkmobile.io/parking/locations/ny/new-york-city-parking/parking-lot/laz-parking-battery-parking-garage). The four valet settings draw on listings for [Canal](https://www.parkwhiz.com/p/new-york-parking/349-canal-st/?venue_id=126174), [Thompson](https://www.parkme.com/lot/17806/221-thompson-st), [Elizabeth](https://ipark.com/garage/44-elizabeth-street-parking-corp/) and [Lafayette](https://www.parkme.com/lot/13602/403-lafayette-st).

## What the game builds

The game fits a playable subset of spaces, equipment and lanes inside each surveyed footprint. It caps the number of decks by building height, turning space and headroom. Other businesses sharing the parcel keep their frontage. A short site may stay at one level, and a blocked site can keep just its sign. A mixed-use building with unknown parking floors does not get converted into a full-height garage. Elsewhere service style is an estimate. Operating hours, prices, interior routes, the valet's tandem bay and available spaces are game design choices.

Cars with a title keep their garage ticket in the ownership save. At pickup, the customer's machine handles the valet job. Other online occupants must leave the vehicle before a handoff. Claims on borrowed street cars last for the current session.

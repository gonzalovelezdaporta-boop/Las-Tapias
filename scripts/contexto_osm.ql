[out:json][timeout:90];
(
 way["highway"](-32.231,-65.202,-31.900,-65.000);
 way["waterway"](-32.231,-65.202,-31.900,-65.000);
 way["natural"="water"](-32.231,-65.202,-31.900,-65.000);
 way["waterway"="riverbank"](-32.231,-65.202,-31.900,-65.000);
 nwr["place"~"^(city|town|village|hamlet|isolated_dwelling|locality|suburb|neighbourhood)$"](-32.231,-65.202,-31.900,-65.000);
 way["boundary"="administrative"](-32.231,-65.202,-31.900,-65.000);
 rel["boundary"="administrative"](-32.231,-65.202,-31.900,-65.000);
);
out geom(-32.25,-65.22,-31.88,-64.98);

var width = 1600,
  height = 1600,
  panelW = 700; // free space right of the map for the bar chart

var parties = [
  { name: "CDU", color: "#000000" },
  { name: "SPD", color: "#e3000f" },
  { name: "GRÜNE", color: "#46962b" },
  { name: "DIE LINKE", color: "#be3075" },
  { name: "FDP", color: "#ffed00" },
  { name: "FREIE WÄHLER", color: "#f7a600" },
  { name: "AfD", color: "#8b5a2b" },
];

var svg = d3
  .select("body")
  .append("svg")
  .attr("viewBox", "0 0 " + (width + panelW) + " " + height)
  .style("max-width", "1000px");

var electionData = {};
d3.json("Landtagswahl.json", function (d) {
  for (var i = 0; i < d.length; i++) {
    console.log(d[i]);
    electionData[d[i].Gebietsbezeichnung] = d[i];
  }
  // load map after data callback so it doesn't run in parallel
  d3.json("hessenWGS84.json", drawMap);
});

// alias because map and data name these two differently
var alias = { "Kassel I": "Kassel-Stadt I", "Kassel II": "Kassel-Stadt II" };

/**
 * Returns parties with results sorted by their votes for a given election district
 * @param {String} lwkName The district to fetch results for
 * @return A sorted list of the parties objects appending their votes in percent
 */
function results(lwkName) {
  var row = electionData[alias[lwkName] || lwkName];
  return parties
    .map((p) => ({ ...p, pct: row[p.name + " Wahlkreisstimmen (%)"] }))
    .sort((a, b) => b.pct - a.pct);
}

/**
 * Main function drawing the map, coloring the districts and showing a bar-chart if hovered
 */
function drawMap(error, mapData) {
  var features = mapData.features;

  var projection = d3.geoMercator();
  var geopath = d3.geoPath(projection);

  projection.fitSize([width, height], {
    type: "FeatureCollection",
    features: features,
  });

  // color the districts with the winner's color and add the mouseover functionality
  svg
    .append("g")
    .attr("class", "region")
    .selectAll("path")
    .data(features)
    .enter()
    .append("path")
    .attr("class", function (d) {
      return "LWK" + d.properties.LWK;
    })
    .attr("d", geopath)
    .attr("fill", function (d) {
      return results(d.properties.LWK_NAME)[0].color;
    })
    .on("mouseover", showChart);

  // bar chart panel right of the map with a fixed 0-50 scale so districts are comparable
  var chart = svg
    .append("g")
    .attr("transform", "translate(" + (width + 20) + ",250)");
  var labelW = 250,
    barW = 380,
    chartH = 420;
  var x = d3.scaleLinear().domain([0, 50]).range([0, barW]);
  var y = d3
    .scaleBand()
    .domain(parties.map((p) => p.name))
    .range([0, chartH])
    .padding(0.15);
  var title = chart
    .append("text")
    .attr("y", -40)
    .attr("font-size", 44)
    .attr("font-family", "Arial");

  // bars for each party in fixed order
  var bars = chart
    .selectAll("g")
    .data(parties)
    .enter()
    .append("g")
    .attr("transform", function (p) {
      return "translate(0," + y(p.name) + ")";
    });

  // party name
  bars
    .append("text")
    .attr("x", labelW - 10)
    .attr("y", y.bandwidth() / 2)
    .attr("dy", "0.35em")
    .attr("text-anchor", "end")
    .attr("font-size", 34)
    .attr("font-family", "Arial")
    .text(function (p) {
      return p.name;
    });

  // bar placeholder with no value yet (set on hover)
  bars
    .append("rect")
    .attr("x", labelW)
    .attr("height", y.bandwidth())
    .attr("width", 0)
    .attr("fill", function (p) {
      return p.color;
    });

  // percentage next to the bar (set on hover)
  bars
    .append("text")
    .attr("class", "pct")
    .attr("y", y.bandwidth() / 2)
    .attr("dy", "0.35em")
    .attr("font-size", 34)
    .attr("font-family", "Arial");

  /**
   * Draws a bar-chart with d3.js for the given district
   * @param {*} d
   */
  function showChart(d) {
    d3.select(this).raise(); // draw hovered shape on top so its outline is not hidden by neighbours
    title.text(d.properties.LWK_NAME);

    // party name --> percentage for this district
    var share = {};
    results(d.properties.LWK_NAME).forEach(function (r) {
      share[r.name] = r.pct;
    });

    bars.select("rect").attr("width", function (p) {
      return x(share[p.name]);
    });
    bars
      .select(".pct")
      .attr("x", function (p) {
        return labelW + x(share[p.name]) + 8;
      })
      .text(function (p) {
        return share[p.name] + " %";
      });
  }
}

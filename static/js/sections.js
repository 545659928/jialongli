// Turns the h2 sections of a page into tabs and adds "Expand all" and a publication search.
// Without JavaScript the page stays a plain list of <details> sections.
(function () {
  var root = document.querySelector(".prose");
  var nav = root && root.querySelector(".jp-nav");
  if (!nav) return;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function items(scope) {
    return Array.from(scope.querySelectorAll("details > ol > li, details > ul > li"));
  }

  // Panels: everything from one h2 up to the next.
  var panels = Array.from(root.querySelectorAll(":scope > h2")).map(function (h2) {
    var panel = el("section", "tab-panel");
    var id = h2.id;
    var node = h2.nextSibling;
    h2.before(panel);
    h2.classList.add("visually-hidden");
    h2.removeAttribute("id");
    panel.append(h2);
    while (node && !(node.nodeType === 1 && node.tagName === "H2")) {
      var next = node.nextSibling;
      panel.append(node);
      node = next;
    }
    panel.id = "panel-" + id;
    panel.dataset.key = id;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "tab-" + id);
    return panel;
  });

  // Tabs.
  var bar = el("div", "tabs");
  bar.setAttribute("role", "tablist");
  var tabs = panels.map(function (panel) {
    var b = el("button", "tab", panel.querySelector("h2").textContent);
    b.type = "button";
    b.id = "tab-" + panel.dataset.key;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", panel.id);
    b.addEventListener("click", function () {
      show(panel.dataset.key);
      history.replaceState(null, "", "#" + panel.dataset.key);
    });
    bar.append(b);
    return b;
  });
  bar.addEventListener("keydown", function (e) {
    var step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    var next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });
  nav.replaceWith(bar);

  function show(key) {
    panels.forEach(function (p, i) {
      var on = p.dataset.key === key;
      // "until-found" keeps hidden tabs reachable with the browser's own page search.
      if (on) p.removeAttribute("hidden");
      else p.setAttribute("hidden", "until-found");
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
      tabs[i].tabIndex = on ? 0 : -1;
    });
  }
  panels.forEach(function (p) {
    p.addEventListener("beforematch", function () { show(p.dataset.key); });
  });

  // Counts, and fixed numbers so that a filtered list keeps its numbering.
  root.querySelectorAll("details[data-count]").forEach(function (d) {
    var c = el("span", "fold-count", String(items(d.parentNode).filter(function (li) { return d.contains(li); }).length));
    d.querySelector("summary").append(c);
  });
  root.querySelectorAll("details > ol").forEach(function (ol) {
    Array.from(ol.children).forEach(function (li, i) { li.value = ol.start + i; });
  });

  // Dates in monospace. In the paper lists only the publication date, since page ranges look like years.
  var DATE = "(?:19|20)\\d{2}(?:[./]\\d{1,2})?";
  panels.forEach(function (panel) {
    var re = panel.dataset.key === "publications"
      ? new RegExp("(?<=, )" + DATE + "(?=[.\\s]|$)", "g")
      : new RegExp("\\b" + DATE + "(?:\\s?[-\u2013~](?:present|" + DATE + ")?)?", "g");
    items(panel).forEach(function (li) {
      var walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.parentNode.closest("a, em, u")) nodes.push(walker.currentNode);
      }
      if (panel.dataset.key === "publications") {
        nodes = nodes.filter(function (n) { re.lastIndex = 0; return re.test(n.textContent); }).slice(0, 1);
      }
      nodes.forEach(function (node) {
        var text = node.textContent, last = 0, m, parts = [];
        re.lastIndex = 0;
        while ((m = re.exec(text))) {
          parts.push(text.slice(last, m.index), el("span", "date", m[0]));
          last = m.index + m[0].length;
          if (panel.dataset.key === "publications") break;
        }
        if (parts.length) node.replaceWith.apply(node, parts.concat(text.slice(last)));
      });
    });
  });

  // Toolbar of each tab.
  panels.forEach(function (panel) {
    var folds = Array.from(panel.querySelectorAll("details.fold"));
    var tools = el("div", "fold-tools");
    var all = el("button", "fold-all", "Expand all");
    all.type = "button";
    function label() {
      all.textContent = folds.every(function (d) { return d.open; }) ? "Collapse all" : "Expand all";
    }
    all.addEventListener("click", function () {
      var open = !folds.every(function (d) { return d.open; });
      folds.forEach(function (d) { d.open = open; });
    });
    folds.forEach(function (d) { d.addEventListener("toggle", label); });

    if (panel.dataset.key === "publications") {
      var box = el("input", "pub-search");
      var status = el("span", "pub-status");
      var lis = items(panel);
      var text = lis.map(function (li) { return li.textContent.toLowerCase(); });
      box.type = "search";
      box.placeholder = "Search publications";
      box.setAttribute("aria-label", box.placeholder);
      status.setAttribute("role", "status");
      box.addEventListener("input", function () {
        var words = box.value.toLowerCase().split(/\s+/).filter(Boolean);
        var hits = 0;
        lis.forEach(function (li, i) {
          var ok = words.every(function (w) { return text[i].includes(w); });
          li.hidden = !ok;
          if (ok) hits++;
        });
        folds.forEach(function (d) {
          var n = items(panel).filter(function (li) { return d.contains(li) && !li.hidden; }).length;
          d.hidden = n === 0;
          d.open = words.length > 0 && n > 0;
          d.querySelector(".fold-count").textContent = String(n);
        });
        status.textContent = words.length ? hits + " of " + lis.length : "";
      });
      tools.append(box, status);
    }
    tools.append(all);
    panel.querySelector("h2").after(tools);
  });

  // #members opens a tab; #awards opens its tab and that section.
  function fromHash() {
    var key = decodeURIComponent(location.hash.slice(1));
    var panel = panels.find(function (p) { return p.dataset.key === key; });
    var fold = !panel && key && document.getElementById(key);
    if (fold && fold.matches("details.fold")) {
      show(fold.closest(".tab-panel").dataset.key);
      fold.open = true;
      fold.scrollIntoView();
    } else {
      show(panel ? key : panels[0].dataset.key);
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

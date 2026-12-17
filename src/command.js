// The Run report command on every table's form, grid and subgrid (the Application Ribbon in this solution).
// Opens brc_/reportrunner/runner.html beside the record: a side pane online, a side dialog in a 9.1 on-premises Unified Interface app,
// a pop-up in the 9.1 legacy web client. The table, records and view go through sessionStorage, and only their key
// through the URL: Dataverse refuses angle brackets in a web resource's data, and a view's FetchXML is full of them.
var ReportRunner = window.ReportRunner || {};
window.ReportRunner = ReportRunner;

(function () {
  var PAGE = "brc_/reportrunner/runner.html";
  var PANE = "brc_reportrunner";
  var WIDTH = 480;
  var counts = {}; // "table|visibility" -> Promise<boolean>, for the enable rule; one query per table per page load

  function id(value) {
    return String(value || "").replace(/[{}]/g, "").toLowerCase();
  }

  function store(data) {
    var key = "brc-rr:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    // ponytail: entries stay for the browser tab's life (a few KB each); a refreshed pane still finds its record.
    window.sessionStorage.setItem(key, JSON.stringify(data));
    return key;
  }

  ReportRunner.openRunner = function (data) {
    var key = store(data);
    var panes = Xrm.App && Xrm.App.sidePanes;
    if (panes) {
      var existing = panes.getPane(PANE);
      var ready = existing ? Promise.resolve(existing) : panes.createPane({ title: "Run report", paneId: PANE, canClose: true, width: WIDTH });
      return ready.then(function (pane) {
        panes.state = 1; // expanded
        pane.select();
        return pane.navigate({ pageType: "webresource", webresourceName: PAGE, data: key });
      });
    }
    try {
      if (Xrm.Navigation && typeof Xrm.Navigation.navigateTo === "function") {
        // No title: navigateTo's title isn't supported on-premises.
        return Promise.resolve(Xrm.Navigation.navigateTo(
          { pageType: "webresource", webresourceName: PAGE, data: key },
          { target: 2, position: 2, width: { value: WIDTH, unit: "px" } }
        )).catch(function () { return popUp(key); });
      }
    } catch (e) {
      // the legacy web client may have navigateTo and refuse it
    }
    return popUp(key);
  };

  function popUp(key) {
    Xrm.Navigation.openWebResource(PAGE, { width: WIDTH + 40, height: 800, openInNewWindow: true }, key);
    return Promise.resolve();
  }

  /** Form command. CrmParameter: PrimaryControl. */
  ReportRunner.openForm = function (formContext) {
    var recordId = id(formContext.data.entity.getId());
    if (!recordId) return Xrm.Navigation.openAlertDialog({ text: "Save the record before running a report on it." });
    return ReportRunner.openRunner({ mode: "form", table: formContext.data.entity.getEntityName(), ids: [recordId] });
  };

  /** Grid and subgrid command. CrmParameters: SelectedControl, SelectedControlSelectedItemIds, SelectedEntityTypeName. */
  ReportRunner.openGrid = function (gridControl, selectedIds, entityName) {
    var viewFetchXml = null;
    try {
      if (gridControl && typeof gridControl.getFetchXml === "function") viewFetchXml = gridControl.getFetchXml() || null;
    } catch (e) {
      viewFetchXml = null;
    }
    return ReportRunner.openRunner({ mode: "grid", table: entityName, ids: (selectedIds || []).map(id), viewFetchXml: viewFetchXml });
  };

  /** Enable rule: show the command only where the table has reports for that place (2 forms, 3 grids). */
  ReportRunner.hasReports = function (entityName, visibility) {
    var key = entityName + "|" + visibility;
    if (!counts[key]) {
      counts[key] = Xrm.Utility.getEntityMetadata(entityName, [])
        .then(function (meta) {
          var fetchXml =
            "<fetch top='1'><entity name='report'><attribute name='reportid'/>" +
            "<link-entity name='reportvisibility' from='reportid' to='reportid' link-type='inner'><filter>" +
            "<condition attribute='visibilitycode' operator='eq' value='" + Number(visibility) + "'/></filter></link-entity>" +
            "<link-entity name='reportentity' from='reportid' to='reportid' link-type='inner'><filter>" +
            "<condition attribute='objecttypecode' operator='eq' value='" + Number(meta.ObjectTypeCode) + "'/></filter></link-entity>" +
            "</entity></fetch>";
          return Xrm.WebApi.retrieveMultipleRecords("report", "?fetchXml=" + encodeURIComponent(fetchXml));
        })
        .then(function (result) { return result.entities.length > 0; })
        .catch(function () { return true; }); // when in doubt, show it: the pane explains
    }
    return counts[key];
  };
})();

// Markup shapes captured from Dataverse online (bracecast-dev, December 2026), trimmed to what the code reads.
// Session IDs, view state and signatures are replaced with placeholders.

export const viewerPage = `<!DOCTYPE html><html><head><title>Report Viewer: Account Summary</title></head><body>
<form id="reportForm" action="/CRMReports/rsviewer/reportviewer.aspx" method="post" target="resultFrame">
<input type="hidden" name="id" value="{5aa49fe5-54db-f111-84e9-6045bdcd7fae}">
<input type="hidden" name="uniquename" value="unqorg">
<input type="hidden" name="iscustomreport" value="false">
<input type="hidden" name="reportnameonsrs" value="1033{8FFD003A-3E1A-4A5B-9264-D2595072D112}">
<input type="hidden" name="signatureid" value="11111111-2222-3333-4444-555555555555">
<input type="hidden" name="reporttypecode" value="1">
<input type="hidden" name="reportName" value="Account Summary">
<input type="hidden" name="isScheduledReport" value="false">
<input type="hidden" name="CRM_Filter" value="">
<input type="hidden" name="CRM_FilterText" value="">
</form><iframe name="resultFrame" src="/_static/blank.htm"></iframe></body></html>`;

export const errorRedirect = `<!DOCTYPE html><html><head><script type='text/javascript'>window.location.href = '/_common/error/errorhandler.aspx?BackUri=https%3a%2f%2forg.crm.dynamics.com%2fmain.aspx&ErrorCode=0x80040494&inline=1&Parm0=%0d%0a%0d%0aThe%20report%20query%20contains%20invalid%20FetchXML.%20Contact%20your%20Microsoft%20Dynamics%20365%20administrator.&Parm1=%28rsProcessingAborted%29&RequestUri=%2fCRMReports%2frsviewer%2freportviewer.aspx&user_lcid=1033';</script></head><body></body></html>`;

export const unexpectedError = `<!DOCTYPE html><html><head><title>Microsoft Dynamics 365 : Unexpected Error</title></head><body>An error has occurred.</body></html>`;

// The ReportViewer page for the sample parameter-test.rdl: a select, a text box, a date, a Boolean radio pair.
export const reportViewerPage = `<!DOCTYPE html><html><head><title>CRM Report Viewer</title></head><body>
<form method="post" action="./reportviewer.aspx" id="ReportViewerForm">
<input type="hidden" name="__EVENTTARGET" id="__EVENTTARGET" value="">
<input type="hidden" name="__EVENTARGUMENT" id="__EVENTARGUMENT" value="">
<input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="VIEWSTATE">
<input type="hidden" name="reportViewer$ctl03$ctl00" value="">
<table id="ParameterTable_reportViewer_ctl08" class="ParametersFrame ParamsGrid MenuBarBkGnd"><tbody><tr><td>
<table id="ParametersGridreportViewer_ctl08"><tbody><tr>
<td class="ParamLabelCell"><label for="reportViewer_ctl08_ctl04_ddValue"><span>Greeting</span></label></td>
<td class="ParamEntryCell"><div id="reportViewer_ctl08_ctl04"><select id="reportViewer_ctl08_ctl04_ddValue" name="reportViewer$ctl08$ctl04$ddValue" class="aspNetDisabled" disabled="disabled">
<option value="3374a4aa-746a-42ef-a29d-073d76e8b0b8">&lt;Select a Value&gt;</option><option selected="selected" value="1">Hello</option><option value="2">Bonjour</option></select></div></td>
<td class="InterParamPadding"></td>
<td class="ParamLabelCell"><label for="reportViewer_ctl08_ctl06_txtValue"><span>Note</span></label></td>
<td class="ParamEntryCell"><div id="reportViewer_ctl08_ctl06"><table><tbody><tr><td>
<input id="reportViewer_ctl08_ctl06_txtValue" name="reportViewer$ctl08$ctl06$txtValue" type="text" class="aspNetDisabled DisabledTextBox" disabled="disabled" value="none"></td></tr></tbody></table></div></td>
</tr><tr>
<td class="ParamLabelCell"><label for="reportViewer_ctl08_ctl08_txtValue"><span>As of</span></label></td>
<td class="ParamEntryCell"><div id="reportViewer_ctl08_ctl08"><div><table><tbody><tr><td>
<input id="reportViewer_ctl08_ctl08_txtValue" name="reportViewer$ctl08$ctl08$txtValue" type="text" class="aspNetDisabled DisabledTextBox" disabled="disabled" value="1/1/2026"></td>
<td><button id="reportViewer_ctl08_ctl08_ctl01" class="chromeless-button glyphui glyphui-calendar"></button></td></tr></tbody></table></div></div></td>
<td class="InterParamPadding"></td>
<td class="ParamLabelCell"><label for="reportViewer_ctl08_ctl10_rbTrue"><span>Shout</span></label></td>
<td class="ParamEntryCell"><div id="reportViewer_ctl08_ctl10"><table><tbody><tr>
<td><span class="aspNetDisabled"><input id="reportViewer_ctl08_ctl10_rbTrue" name="reportViewer$ctl08$ctl10$reportViewer_ctl08_ctl10" type="radio" disabled="disabled" value="rbTrue"><label for="reportViewer_ctl08_ctl10_rbTrue">True</label></span></td>
<td><span class="aspNetDisabled"><input id="reportViewer_ctl08_ctl10_rbFalse" name="reportViewer$ctl08$ctl10$reportViewer_ctl08_ctl10" type="radio" disabled="disabled" checked="checked" value="rbFalse"><label for="reportViewer_ctl08_ctl10_rbFalse">False</label></span></td>
</tr></tbody></table></div></td>
</tr></tbody></table></td>
<td></td><td class="SubmitButtonCell"><input id="reportViewer_ctl08_ctl00" name="reportViewer$ctl08$ctl00" type="submit" class="SubmitButton" value="View Report"></td>
</tr></tbody></table>
<input type="hidden" name="reportViewer$ToggleParam$store" value="">
<input type="text" name="reportViewer$ctl09$ctl00$CurrentPage" value="1">
<select name="reportViewer$ctl09$ctl02$ctl00"><option value="PageWidth">Page Width</option><option selected="selected" value="100">100%</option></select>
<input type="hidden" name="__VIEWSTATEGENERATOR" value="12345678">
</form>
<script type="text/javascript">Microsoft.Reporting.WebFormsClient._InternalReportViewer.prototype.init({"ExportUrlBase":"\\/Reserved.ReportViewerWebControl.axd?ReportSession=abcdefghijklmnopqrstuvwx\\u0026Culture=1033\\u0026CultureOverrides=True\\u0026UICulture=1033\\u0026UICultureOverrides=True\\u0026ReportStack=1\\u0026ControlID=0123456789abcdef0123456789abcdef\\u0026RSProxy=x\\u0026OpType=Export\\u0026FileName=Report\\u0026ContentDisposition=OnlyHtmlInline\\u0026Format=","Other":1});</script>
</body></html>`;

// A dependent parameter: the select posts back when it changes (cascading parameters).
export const cascadingPage = `<!DOCTYPE html><html><body><form method="post" action="./reportviewer.aspx">
<input type="hidden" name="__EVENTTARGET" value=""><input type="hidden" name="__EVENTARGUMENT" value="">
<table id="ParametersGridreportViewer_ctl08"><tbody><tr>
<td class="ParamLabelCell"><label><span>Country</span></label></td>
<td class="ParamEntryCell"><select name="reportViewer$ctl08$ctl04$ddValue" id="reportViewer_ctl08_ctl04_ddValue" onchange="javascript:setTimeout('__doPostBack(\\'reportViewer$ctl08$ctl04$ddValue\\',\\'\\')', 0)" disabled="disabled">
<option value="0">&lt;Select a Value&gt;</option><option value="1" selected="selected">Canada</option><option value="2">France</option></select></td>
<td class="ParamLabelCell"><label><span>Include empty</span></label></td>
<td class="ParamEntryCell"><input type="text" name="reportViewer$ctl08$ctl06$txtValue" value=""><input id="reportViewer_ctl08_ctl06_cbNull" type="checkbox" name="reportViewer$ctl08$ctl06$cbNull" checked="checked"><label for="reportViewer_ctl08_ctl06_cbNull">NULL</label></td>
</tr></tbody></table>
<input type="submit" name="other$button" value="Other">
</form></body></html>`;

export const accountSummaryDefaultFilter = `<ReportFilter><ReportEntity paramname="CRM_FilteredAccount"><fetch version="1.0" output-format="xml-platform" mapping="logical" distinct="false"><entity name="account"><all-attributes /><filter type="and"><condition attribute="accountid" operator="eq" /></filter></entity></fetch></ReportEntity></ReportFilter>`;

export const customDefaultFilter = `<ReportFilter><ReportEntity paramname="CRM_FilteredAccount" donotconvert="1"><fetch><entity name="account"><all-attributes /></entity></fetch></ReportEntity></ReportFilter>`;

export const twoEntityDefaultFilter = `<ReportFilter><ReportEntity paramname="CRM_FilteredAccount" donotconvert="1"><fetch><entity name="account"><all-attributes /><filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter></entity></fetch></ReportEntity><ReportEntity paramname="CRM_FilteredContact" donotconvert="1"><fetch><entity name="contact"><all-attributes /><filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter></entity></fetch></ReportEntity></ReportFilter>`;

export const accountView = `<fetch version="1.0" output-format="xml-platform" mapping="logical" distinct="false" count="50" page="1" returntotalrecordcount="true"><entity name="account"><attribute name="name" /><attribute name="accountid" /><order attribute="name" descending="false" /><filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter><link-entity name="contact" from="contactid" to="primarycontactid" alias="pc"><attribute name="emailaddress1" /><filter><condition attribute="lastname" operator="like" value="T%" /></filter></link-entity></entity></fetch>`;

// A multi-value parameter as SSRS draws it: a read-only summary box and a drop-down of checkboxes, Select All first.
// (Shape from the ReportViewer control; not yet captured from a server.)
export const multiValuePage = `<!DOCTYPE html><html><body><form method="post" action="./reportviewer.aspx">
<table id="ParametersGridreportViewer_ctl08"><tbody><tr>
<td class="ParamLabelCell"><label><span>Owners</span></label></td>
<td class="ParamEntryCell"><div id="reportViewer_ctl08_ctl04"><input name="reportViewer$ctl08$ctl04$txtValue" type="text" readonly="readonly" value="Alice">
<div id="reportViewer_ctl08_ctl04_divDropDown"><span><input id="reportViewer_ctl08_ctl04_divDropDown_ctl00" type="checkbox" name="reportViewer$ctl08$ctl04$divDropDown$ctl00"><label for="reportViewer_ctl08_ctl04_divDropDown_ctl00">(Select All)</label></span><br>
<span><input id="reportViewer_ctl08_ctl04_divDropDown_ctl01" type="checkbox" name="reportViewer$ctl08$ctl04$divDropDown$ctl01" checked="checked"><label for="reportViewer_ctl08_ctl04_divDropDown_ctl01">Alice</label></span><br>
<span><input id="reportViewer_ctl08_ctl04_divDropDown_ctl02" type="checkbox" name="reportViewer$ctl08$ctl04$divDropDown$ctl02"><label for="reportViewer_ctl08_ctl04_divDropDown_ctl02">Bob</label></span>
<input type="hidden" name="reportViewer$ctl08$ctl04$divDropDown$ctl01$HiddenIndices" value="0"></div></div></td>
</tr></tbody></table></form></body></html>`;
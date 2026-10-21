import{r as c,s as M,x as ce,n as O,p as V,a as fe,b as de,c as ge,E as be,j as e,L as Y,o as H,e as ye,u as ve}from"./index-Bdwfgdrn.js";import{l as ee}from"./audit-DL7V6c1D.js";import{a as we}from"./s3-storage-D4upF-Ug.js";import{D as ae}from"./DatePickerDMY-CmAjKU0c.js";import{f as U,a as z,W as me,R as te}from"./RichTextEditor-B9trqNkA.js";import{r as je}from"./index-Cug3Gdfp.js";import{P as _e}from"./PartnerBranchPrivacyShield-CyjmBqxq.js";const Ne=a=>!!a.follow_up_date&&a.status!=="resolved"&&a.status!=="closed"&&new Date(a.follow_up_date+"T00:00:00")<new Date,le={employee_id:"",type:"verbal_warning",title:"",description:"",severity:"medium",status:"open",incident_date:new Date().toISOString().split("T")[0],follow_up_date:"",witnesses:"",action_taken:"",pip_start_date:"",pip_end_date:"",pip_goals:"",warning_type:"first_written_warning",warning_date:new Date().toISOString().split("T")[0],action_to_take:"",employee_promise:"",remark:"",document_url:"",document_name:"",document_file:null};function ke({targetBranch:a,isPartnerBranchBlocked:t,isLeader:s,isSuperAdmin:r,myEmployeeId:m}){const[n,l]=c.useState([]),[p,o]=c.useState([]),[i,u]=c.useState([]),[d,h]=c.useState(!0),v=c.useCallback(async()=>{h(!0);try{const{data:x}=await M.from("branches").select("id, name").is("deleted_at",null).order("name");u(x||[]);const{data:D,error:T}=await M.from("employees").select("id, first_name, last_name, display_name, full_name, kh_name, department, role, position, avatar_url, branch_id, biometric_user_id, employee_code, status, branches(id, name)").is("deleted_at",null).order("first_name",{ascending:!0}).limit(2e3);T&&console.warn("Disciplinary employees query error:",T);const N=(D||[]).map(g=>{var E,$;const R=((E=g.display_name)==null?void 0:E.trim())||(($=g.full_name)==null?void 0:$.trim())||`${g.last_name||""} ${g.first_name||""}`.trim()||"Employee";return{id:g.id,first_name:g.first_name,last_name:g.last_name,display_name:g.display_name,full_name:R,kh_name:g.kh_name,department:g.department||"General",role:g.position||g.role||"Staff",avatar_url:g.avatar_url,branch_id:g.branch_id,employee_id:g.biometric_user_id||g.employee_code||g.id.substring(0,8).toUpperCase(),branches:Array.isArray(g.branches)?g.branches[0]:g.branches}});N.sort((g,R)=>{const E=ce(g.employee_id,R.employee_id);return E!==0?E:`${g.last_name} ${g.first_name}`.localeCompare(`${R.last_name} ${R.first_name}`)}),o(N);const W=N.map(g=>g.id);let k=[],j=M.from("disciplinary_records").select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))").is("deleted_at",null);if(!r)if(s&&a&&a!=="all")j=j.or(`branch_id.is.null,branch_id.eq.${a}`);else{const g=m||W[0];g&&(j=j.eq("employee_id",g))}const{data:f,error:S}=await j.order("created_at",{ascending:!1});if(S){console.warn("Scoped disciplinary query fallback:",S);const{data:g}=await M.from("disciplinary_records").select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))").is("deleted_at",null).order("created_at",{ascending:!1}),R=g||[];a&&a!=="all"&&!r?k=R.filter(E=>{var $;return!E.branch_id||E.branch_id===a||(($=E.employees)==null?void 0:$.branch_id)===a}):k=R}else k=f||[];l(k)}catch(x){console.error("Failed to load disciplinary data:",x)}finally{h(!1)}},[a,s,r,m]);return c.useEffect(()=>{v()},[v]),{records:n,setRecords:l,employees:p,branches:i,loading:d,fetchData:v}}function Ce(a){const t=["Employee ID","Employee","Department","Role","Warning / Case Title","Warning Type","Severity","Status","Warning Date","Follow Up Date","Description of Warning","Action to Take","Employee Promise","Remark","Attachment URL","Logged By","Resolution Date"],s=a.map(l=>{var d,h,v,x;const p=((d=l.employees)==null?void 0:d.employee_id)||((h=l.employee_id)==null?void 0:h.substring(0,8))||"",o=l.employees?O(l.employees):"",i=((v=l.employees)==null?void 0:v.department)||"",u=((x=l.employees)==null?void 0:x.role)||"";return[`"${p}"`,`"${o.replace(/"/g,'""')}"`,`"${i.replace(/"/g,'""')}"`,`"${u.replace(/"/g,'""')}"`,`"${l.title.replace(/"/g,'""')}"`,`"${l.warning_type||l.type}"`,`"${l.severity}"`,`"${l.status}"`,`"${l.warning_date||l.incident_date||""}"`,`"${l.follow_up_date||""}"`,`"${(l.description||"").replace(/"/g,'""')}"`,`"${(l.action_to_take||l.action_taken||"").replace(/"/g,'""')}"`,`"${(l.employee_promise||"").replace(/"/g,'""')}"`,`"${(l.remark||l.notes||"").replace(/"/g,'""')}"`,`"${(l.document_url||"").replace(/"/g,'""')}"`,`"${l.created_by||""}"`,`"${l.resolved_at||""}"`].join(",")}),r="data:text/csv;charset=utf-8,"+[t.join(","),...s].join(`
`),m=encodeURI(r),n=document.createElement("a");return n.setAttribute("href",m),n.setAttribute("download",`disciplinary_records_${new Date().toISOString().slice(0,10)}.csv`),document.body.appendChild(n),n.click(),document.body.removeChild(n),!0}function C(a){return a?String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"):""}function De(a,t){var S,g,R,E,$,y,A,b;const s=t||a.employees,r=s?O(s):"Sin Thearith",m=(t==null?void 0:t.employee_code)||(t==null?void 0:t.biometric_user_id)||((S=a.employees)==null?void 0:S.employee_id)||"3783",n=(t==null?void 0:t.avatar_url)||((g=a.employees)==null?void 0:g.avatar_url),l=(t==null?void 0:t.position)||(t==null?void 0:t.role)||((R=a.employees)==null?void 0:R.role)||"Staff",p=l.toLowerCase().startsWith("staff")?l:`Staff, ${l}`,o=(t==null?void 0:t.department)||(t==null?void 0:t.division)||((E=a.employees)==null?void 0:E.department)||"PROCESSING CENTER",i=(t==null?void 0:t.line_manager)||(t!=null&&t.manager?O(t.manager):"Unknown"),u=t!=null&&t.employment_type?t.employment_type.toUpperCase():"FULL-TIME",d=t!=null&&t.contract_type?t.contract_type.toUpperCase():"PERMANENT (UDC)",h=(t==null?void 0:t.site)||(($=t==null?void 0:t.work_locations)==null?void 0:$.name)||((y=t==null?void 0:t.branches)==null?void 0:y.name)||((A=a.branches)==null?void 0:A.name)||"8887",v=(t==null?void 0:t.join_date)||(t==null?void 0:t.start_date)||((b=a.employees)==null?void 0:b.join_date)||"2025-07-28",x=U(v),w=(t==null?void 0:t.contract_rate_currency)||"USD",D=(t==null?void 0:t.contract_rate_frequency)||"Monthly",T=a.warning_type||a.type||"First Written",F=U(a.warning_date||a.incident_date),N=U(a.warning_date||a.incident_date||a.created_at),W=z(a.description),k=z(a.action_to_take||a.action_taken),_=z(a.employee_promise),j=(a.remark||a.notes||"").replace(/\[VOIDED\]/gi,"").trim(),f=a.status==="voided"||a.status==="void"||a.remark&&a.remark.includes("[VOIDED]");return`<!DOCTYPE html>
<html lang="km">
<head>
  <meta charset="UTF-8">
  <title></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:ital,wght@0,300..700;1,300..700&family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Kantumruy+Pro:ital,wght@0,300..700;1,300..700&family=Inter:wght@300;400;500;600;700;800&display=swap');

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Kantumruy Pro', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #1e293b;
      background: #f8fafc;
      line-height: 1.8;
      font-size: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .top-banner {
      position: sticky;
      top: 0;
      z-index: 9999;
      background: #0f172a;
      color: #ffffff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 4px 10px rgba(0,0,0,0.15);
    }
    .btn-print {
      background: #0284c7;
      color: white;
      border: none;
      padding: 8px 18px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    .btn-close {
      background: #334155;
      color: white;
      border: none;
      padding: 8px 14px;
      border-radius: 6px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
      margin-left: 8px;
    }
    .page-container {
      max-width: 860px;
      margin: 20px auto;
      background: #ffffff;
      padding: 36px 44px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.06);
      border-radius: 8px;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 24px;
    }
    .doc-title {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
    }
    .doc-subtitle {
      font-size: 12px;
      color: #0284c7;
      font-weight: 700;
      margin-top: 2px;
    }
    .doc-ref {
      text-align: right;
      font-size: 11px;
      color: #64748b;
      line-height: 1.6;
    }
    .section-header {
      font-size: 12px;
      font-weight: 800;
      color: #0284c7;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 4px;
      margin-top: 20px;
    }
    .section-divider {
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 14px;
    }
    .emp-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
      display: flex;
      gap: 20px;
      align-items: flex-start;
      background: #ffffff;
      margin-bottom: 8px;
    }
    .avatar-box {
      width: 68px;
      display: flex;
      flex-direction: column;
      align-items: center;
      flex-shrink: 0;
    }
    .avatar-img {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid #cbd5e1;
    }
    .badge-employed {
      margin-top: 6px;
      background: #14b8a6;
      color: white;
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .emp-info-grid {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 12px 20px;
      font-size: 11.5px;
    }
    .info-val {
      font-weight: 600;
      color: #0f172a;
      line-height: 1.4;
    }
    .info-lbl {
      font-size: 10px;
      color: #94a3b8;
      margin-top: 1px;
    }
    .rate-pill {
      background: #3b82f6;
      color: white;
      font-size: 8.5px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 3px;
      margin-left: 4px;
    }
    .gross-pill {
      background: #60a5fa;
      color: white;
      font-size: 8.5px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 3px;
      margin-left: 3px;
    }
    .kv-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    .kv-table td {
      padding: 7px 0;
      vertical-align: top;
    }
    .kv-lbl {
      width: 260px;
      color: #475569;
      font-weight: 500;
      padding-right: 14px;
    }
    .kv-val {
      color: #0f172a;
      line-height: 1.85;
      font-weight: 500;
    }
    .attachment-row {
      display: flex;
      gap: 20px;
      font-size: 11.5px;
      padding: 6px 0;
    }
    .attachment-lbl {
      width: 246px;
      color: #475569;
      font-weight: 500;
      flex-shrink: 0;
    }
    .file-bar {
      flex: 1;
      border-bottom: 2px solid #22c55e;
      padding-bottom: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: #1e293b;
      font-weight: 600;
      font-size: 11px;
    }
    .signatures-block {
      margin-top: 36px;
      padding-top: 20px;
      border-top: 1px dashed #cbd5e1;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 24px;
      text-align: center;
      page-break-inside: avoid;
    }
    .sig-line {
      margin-top: 48px;
      border-top: 1px solid #94a3b8;
      padding-top: 6px;
      font-size: 11px;
      font-weight: 700;
      color: #1e293b;
    }
    .sig-role {
      font-size: 10px;
      color: #64748b;
      margin-top: 1px;
    }

    @page {
      size: A4 portrait;
      margin: 0 !important;
    }
    @media print {
      html, body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .no-print {
        display: none !important;
      }
      .page-container {
        margin: 0 !important;
        padding: 14mm 16mm !important;
        box-shadow: none !important;
        max-width: 100% !important;
        width: 100% !important;
        border-radius: 0 !important;
      }
    }
  </style>
</head>
<body>
  <div class="top-banner no-print">
    <div>
      <strong>Employee Warning Record</strong> &bull; ${C(r)} (${C(m)})
    </div>
    <div>
      <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
      <button class="btn-close" onclick="window.close()">✕ Close</button>
    </div>
  </div>

  <div class="page-container">
    <!-- Header -->
    <div class="doc-header">
      <div>
        <div class="doc-title">${C(h)}</div>
        <div class="doc-subtitle">EMPLOYEE WARNING RECORD / លិខិតកត់ត្រាការព្រមានបុគ្គលិក</div>
      </div>
      <div class="doc-ref">
        <div><strong>Doc Ref / លេខយោង:</strong> WRN-${C(a.id.slice(0,8).toUpperCase())}</div>
        <div><strong>Date / កាលបរិច្ឆេទ:</strong> ${C(N)}</div>
        <div><strong>Status / ស្ថានភាព:</strong> ${f?'<span style="color: #64748b; font-weight: 800;">VOIDED</span>':'<span style="color: #0d9488; font-weight: 800;">RECORDED</span>'}</div>
      </div>
    </div>

    <!-- 1. EMPLOYEE INFO -->
    <div class="section-header">EMPLOYEE INFO / ព័ត៌មានបុគ្គលិក</div>
    <div class="section-divider"></div>

    <div class="emp-card">
      <div class="avatar-box">
        ${n?`<img src="${C(n)}" alt="" class="avatar-img" />`:`<div class="avatar-img" style="background:#253C7D;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:16px;">${C(s?s.first_name[0]+s.last_name[0]:"ST")}</div>`}
        <span class="badge-employed">Employed</span>
      </div>

      <div style="flex:1;">
        <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:12px;">${C(r)}</div>

        <div class="emp-info-grid">
          <!-- Col 1 -->
          <div>
            <div class="info-val">${C(m)}</div>
            <div class="info-lbl">Employee Code / លេខកូដបុគ្គលិក</div>
            <div style="height:10px;"></div>
            <div class="info-val">${C(p)}</div>
            <div class="info-lbl">Position / មុខតំណែង</div>
            <div style="height:10px;"></div>
            <div class="info-val" style="text-transform:uppercase;">${C(o)}</div>
            <div class="info-lbl">Department / នាយកដ្ឋាន</div>
          </div>

          <!-- Col 2 -->
          <div>
            <div class="info-val">${C(i)}</div>
            <div class="info-lbl">Supervisor / អ្នកគ្រប់គ្រង</div>
            <div style="height:10px;"></div>
            <div class="info-val">${C(u)}</div>
            <div class="info-lbl">Employee Type / ប្រភេទបុគ្គលិក</div>
            <div style="height:10px;"></div>
            <div class="info-val">${C(d)}</div>
            <div class="info-lbl">Contract Type / ប្រភេទកិច្ចសន្យា</div>
          </div>

          <!-- Col 3 -->
          <div>
            <div class="info-val">${C(h)}</div>
            <div class="info-lbl">Site / ទីតាំងការងារ</div>
            <div style="height:10px;"></div>
            <div class="info-val">
              ${C(w)} *****
              <span class="rate-pill">${C(D)}</span>
              <span class="gross-pill">Gross</span>
            </div>
            <div class="info-lbl">Rate / ប្រាក់បៀវត្ស</div>
            <div style="height:10px;"></div>
            <div class="info-val">${C(x)}</div>
            <div class="info-lbl">Joining Date / ថ្ងៃចូលបម្រើការងារ</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. WARNING INFO -->
    <div class="section-header">WARNING INFO / ព័ត៌មានការព្រមាន</div>
    <div class="section-divider"></div>

    <table class="kv-table">
      <tr>
        <td class="kv-lbl">Warning Type / ប្រភេទការព្រមាន</td>
        <td class="kv-val">${C(T)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Alert Day After Warning(day) / ថ្ងៃជូនដំណឹង</td>
        <td class="kv-val">7</td>
      </tr>
      <tr>
        <td class="kv-lbl">Stop Alert After Alert Day(day) / ថ្ងៃបញ្ឈប់ដំណឹង</td>
        <td class="kv-val">3</td>
      </tr>
      <tr>
        <td class="kv-lbl">Warning Date / កាលបរិច្ឆេទព្រមាន</td>
        <td class="kv-val">${C(F)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Description of Violation / ការពិពណ៌នាកំហុសឆ្គង</td>
        <td class="kv-val" style="white-space:pre-line;">${C(W)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Action to Be Taken / វិធានការត្រូវអនុវត្ត</td>
        <td class="kv-val" style="white-space:pre-line;">${C(k)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Employee Promise / ការសន្យារបស់បុគ្គលិក</td>
        <td class="kv-val" style="white-space:pre-line;">${C(_)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Remark / សម្គាល់ផ្សេងៗ</td>
        <td class="kv-val" style="white-space:pre-line;">${C(j||"—")}</td>
      </tr>
    </table>

    <!-- 3. ATTACHMENT INFO -->
    <div class="section-header">ATTACHMENT INFO / ឯកសារភ្ជាប់</div>
    <div class="section-divider"></div>

    <div class="attachment-row">
      <div class="attachment-lbl">Attachment / ឯកសារភ្ជាប់</div>
      <div class="file-bar">
        <span>📄 ${C(a.document_name||(a.document_url?"photo_2026-09-12_11-24-47.jpg":"No attachment uploaded"))}</span>
        ${a.document_url?"<span>184 KB</span>":""}
      </div>
    </div>

    <!-- Signatures -->
    <div class="signatures-block">
      <div>
        <div class="sig-line">${C(r)}</div>
        <div class="sig-role">Employee Signature / ហត្ថលេខាបុគ្គលិក</div>
      </div>
      <div>
        <div class="sig-line">${C(i!=="Unknown"?i:a.created_by||"Issuing Manager")}</div>
        <div class="sig-role">Issuing Supervisor / ហត្ថលេខាអ្នកគ្រប់គ្រង</div>
      </div>
      <div>
        <div class="sig-line">Human Resources / ធនធានមនុស្ស</div>
        <div class="sig-role">HR Representative / តំណាងផ្នែកធនធានមនុស្ស</div>
      </div>
    </div>
  </div>
</body>
</html>`}function Se(a,t){if(!a)return!1;try{const m=De(a,t).replace("</body>",`
      <script>
        async function triggerPrint() {
          try {
            if (document.fonts && document.fonts.ready) {
              await document.fonts.ready;
            }
          } catch (e) {}
          setTimeout(() => {
            try {
              window.focus();
              window.print();
            } catch (err) {
              console.error(err);
            }
          }, 450);
        }
        if (document.readyState === 'complete') {
          triggerPrint();
        } else {
          window.addEventListener('load', triggerPrint);
        }
      <\/script>
    </body>`),n=new Blob([m],{type:"text/html;charset=utf-8"}),l=URL.createObjectURL(n),p=window.open(l,"_blank");if(p)return p.focus(),!0}catch(s){console.warn("Failed to open PDF window:",s)}return!1}function se(a){if(!a||a==="-"||a==="—")return null;const t=a.trim(),s=t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);if(s){const[,m,n,l]=s,p=new Date(Number(l),Number(n)-1,Number(m));if(!isNaN(p.getTime()))return p}const r=new Date(t);return isNaN(r.getTime())?null:r}function Ee(a,t,s,r){if(!t||t==="all")return!0;const m=se(a.warning_date||a.incident_date||a.created_at);if(!m)return!1;const n=new Date,l=new Date(n.getFullYear(),n.getMonth(),n.getDate()),p=new Date(n.getFullYear(),n.getMonth(),n.getDate(),23,59,59,999);if(t==="today")return m>=l&&m<=p;if(t==="this_week"){const o=l.getDay(),i=new Date(l);i.setDate(l.getDate()-(o===0?6:o-1));const u=new Date(i);return u.setDate(i.getDate()+6),u.setHours(23,59,59,999),m>=i&&m<=u}if(t==="last_week"){const o=l.getDay(),i=new Date(l);i.setDate(l.getDate()-(o===0?6:o-1));const u=new Date(i);u.setDate(i.getDate()-7);const d=new Date(u);return d.setDate(u.getDate()+6),d.setHours(23,59,59,999),m>=u&&m<=d}if(t==="this_month"){const o=new Date(n.getFullYear(),n.getMonth(),1),i=new Date(n.getFullYear(),n.getMonth()+1,0,23,59,59,999);return m>=o&&m<=i}if(t==="last_month"){const o=new Date(n.getFullYear(),n.getMonth()-1,1),i=new Date(n.getFullYear(),n.getMonth(),0,23,59,59,999);return m>=o&&m<=i}if(t==="this_year"){const o=new Date(n.getFullYear(),0,1),i=new Date(n.getFullYear(),11,31,23,59,59,999);return m>=o&&m<=i}if(t==="last_year"){const o=new Date(n.getFullYear()-1,0,1),i=new Date(n.getFullYear()-1,11,31,23,59,59,999);return m>=o&&m<=i}if(t==="custom"){if(s){const o=se(s);if(o&&(o.setHours(0,0,0,0),m<o))return!1}if(r){const o=se(r);if(o&&(o.setHours(23,59,59,999),m>o))return!1}return!0}return!0}function Te(a){const[t,s]=c.useState("all"),[r,m]=c.useState(""),[n,l]=c.useState(""),[p,o]=c.useState(""),[i,u]=c.useState("all"),[d,h]=c.useState(""),[v,x]=c.useState("cards"),[w,D]=c.useState("this_year"),[T,F]=c.useState(""),[N,W]=c.useState(""),[k,_]=c.useState(9),[j,f]=c.useState(1),S=c.useMemo(()=>a.filter(b=>i==="admin"?!b.branch_id:i==="branch"?!!b.branch_id:!0),[a,i]),g=c.useMemo(()=>S.filter(b=>{var I,L,B;if(t==="warnings"){const P=(b.warning_type||b.type||"").toLowerCase();if(!P.includes("warning")&&!P.includes("show_cause"))return!1}if(t==="open"&&b.status!=="open"&&b.status!=="in_progress"||t==="pip"&&b.type!=="pip"||t==="critical"&&b.severity!=="critical"&&b.severity!=="high"||t==="resolved"&&b.status!=="resolved"&&b.status!=="closed"||r&&b.type!==r&&b.warning_type!==r)return!1;if(n){if(n==="open"){if(b.status!=="open"&&b.status!=="in_progress")return!1}else if(n==="resolved"){if(b.status!=="resolved"&&b.status!=="closed")return!1}else if(b.status!==n)return!1}if(p&&b.severity!==p||!Ee(b,w,T,N))return!1;if(d){const P=d.toLowerCase(),K=`${((I=b.employees)==null?void 0:I.last_name)||""} ${((L=b.employees)==null?void 0:L.first_name)||""}`.toLowerCase(),G=(((B=b.employees)==null?void 0:B.employee_id)||b.employee_id||"").toLowerCase(),q=(b.title||"").toLowerCase(),Q=(b.description||"").toLowerCase(),J=(b.employee_promise||"").toLowerCase();if(!K.includes(P)&&!G.includes(P)&&!q.includes(P)&&!Q.includes(P)&&!J.includes(P))return!1}return!0}),[S,t,r,n,p,d,w,T,N]),R=Math.max(1,Math.ceil(g.length/k)),E=Math.min(j,R),$=c.useMemo(()=>g.slice((E-1)*k,E*k),[g,E,k]),y=c.useCallback(b=>{s(b),l(""),m(""),o(""),f(1)},[]);c.useEffect(()=>{f(1)},[d,r,n,p,i,t,w,T,N]);const A=c.useCallback(()=>{Ce(g)},[g]);return{activeTab:t,setActiveTab:s,handleSelectTab:y,totalCount:S.length,filterType:r,setFilterType:m,filterStatus:n,setFilterStatus:l,filterSeverity:p,setFilterSeverity:o,filterScope:i,setFilterScope:u,searchQuery:d,setSearchQuery:h,filterDateOption:w,setFilterDateOption:D,startDate:T,setStartDate:F,endDate:N,setEndDate:W,viewMode:v,setViewMode:x,pageSize:k,setPageSize:_,page:j,setPage:f,warningCount:a.length,openCount:a.filter(b=>b.status==="open"||b.status==="in_progress").length,pipCount:a.filter(b=>b.type==="pip").length,criticalCount:a.filter(b=>b.severity==="critical"||b.severity==="high").length,resolvedCount:a.filter(b=>b.status==="resolved"||b.status==="closed").length,overdueCount:a.filter(b=>Ne(b)).length,filteredRecords:g,totalPages:R,pagedRecords:$,handleExportCSV:A}}function $e({actorName:a,roleName:t,isSuperAdmin:s,targetBranch:r,employees:m,fetchData:n,setSelectedRecord:l,selectedRecord:p,setShowModal:o}){const[i,u]=c.useState(!1),d=c.useCallback(async x=>{var F;const w=x.warning_type||x.type||"first_written_warning",D=x.warning_date||x.incident_date||new Date().toISOString().slice(0,10),T=((F=x.title)==null?void 0:F.trim())||`${w.replace(/_/g," ").replace(/\b\w/g,N=>N.toUpperCase())} - ${D}`;if(!x.employee_id)return V("Validation Error","Please select an employee.","error"),!1;u(!0);try{const N=m.find($=>$.id===x.employee_id),W=s?x.is_admin_scope?null:x.branch_id||(N==null?void 0:N.branch_id)||r:r||(N==null?void 0:N.branch_id)||null;let k=x.document_url||null,_=x.document_name||null;if(x.document_file)try{const $=await we(x.document_file,"disciplinary/warnings");k=$.url,_=$.name}catch($){console.error("Warning attachment upload to AWS S3 failed:",$),V("Attachment Error","Failed to upload document file to AWS S3.","error")}const j=x.action_to_take||x.action_taken||null,f=x.remark||x.notes||null,S=!!x.id,g={employee_id:x.employee_id,type:w,severity:x.severity||"medium",title:T,description:x.description||null,action_taken:j,incident_date:D,follow_up_date:x.follow_up_date||null,branch_id:W,warning_type:w,warning_date:D,action_to_take:j,employee_promise:x.employee_promise||null,remark:f,document_url:k,document_name:_};S||(g.status="open",g.created_by=a);const R=S?M.from("disciplinary_records").update(g).eq("id",x.id):M.from("disciplinary_records").insert(g),{error:E}=await R;if(E)throw E;return V(S?"Record Updated":"Record Created",`Disciplinary record for ${(N==null?void 0:N.first_name)||"Employee"} saved.`,"success"),await ee({module:"disciplinary",action:S?"updated":"created",entityType:"disciplinary_record",actorName:a,actorRole:t,description:`${S?"Updated":"Created"} warning: "${T}"`}),o(!1),await n(),!0}catch(N){return V("Error",N.message||"Failed to save record","error"),!1}finally{u(!1)}},[a,t,s,r,m,n,o]),h=c.useCallback(async x=>{if(confirm("Are you sure you want to void this employee warning?"))try{const{error:w}=await M.from("disciplinary_records").update({status:"voided"}).eq("id",x.id);w&&await M.from("disciplinary_records").update({status:"closed",remark:`${x.remark||""} [VOIDED]`.trim()}).eq("id",x.id),V("Warning Voided","Employee warning has been voided.","success"),await ee({module:"disciplinary",action:"updated",entityType:"disciplinary_record",entityId:x.id,actorName:a,actorRole:t,description:`Voided employee warning: "${x.title||x.warning_type}"`}),await n()}catch(w){V("Error",w.message||"Failed to void warning","error")}},[a,t,n]),v=c.useCallback(async x=>{if(confirm("Are you sure you want to delete this employee warning?"))try{const{error:w}=await M.from("disciplinary_records").update({deleted_at:new Date().toISOString(),deleted_by:a}).eq("id",x.id);if(w)throw w;V("Record Deleted",`Warning "${x.title||x.warning_type}" deleted.`,"success"),await ee({module:"disciplinary",action:"deleted",entityType:"disciplinary_record",entityId:x.id,actorName:a,actorRole:t,description:`Deleted employee warning: "${x.title||x.warning_type}"`}),l(null),await n()}catch(w){V("Error",w.message||"Failed to delete record","error")}},[a,t,l,n]);return{saving:i,handleCreateRecord:d,handleVoidRecord:h,handleDeleteRecord:v}}function Re(){var $;const{user:a}=fe(),t=(($=a==null?void 0:a.user_metadata)==null?void 0:$.display_name)||(a==null?void 0:a.email)||"Unknown",{role:s,isAdmin:r}=de(),m=(s==null?void 0:s.name)||"Staff",{isSuperAdmin:n,isBranchAdmin:l,userBranchId:p,userBranchName:o,targetBranch:i,selectedBranchId:u,effectiveBranchId:d,isPartnerBranchBlocked:h}=ge(),{employee:v}=be(),x=(i&&i!=="all"?i:null)||(u&&u!=="all"&&!u.startsWith("site:")?u:null)||d||p||null,w=(n||l||r||/manager|lead|head|admin|ceo|director|chief|president|officer/i.test(((s==null?void 0:s.name)||"").toLowerCase()))&&!h,D=w,[T,F]=c.useState(null),[N,W]=c.useState(!1),[k,_]=c.useState(le),j=ke({targetBranch:x,isPartnerBranchBlocked:h,isLeader:w,isSuperAdmin:n,myEmployeeId:v==null?void 0:v.id}),f=Te(j.records),S=$e({actorName:t,roleName:m,isSuperAdmin:n,targetBranch:i,employees:j.employees,fetchData:j.fetchData,setSelectedRecord:F,selectedRecord:T,setShowModal:W}),g=c.useCallback(()=>{var I,L,B;const y=x||((I=j.branches.find(P=>P.name===o))==null?void 0:I.id)||((L=j.branches[0])==null?void 0:L.id)||"",b=((B=j.employees.filter(P=>!y||P.branch_id===y)[0])==null?void 0:B.id)||"";_({...le,employee_id:b,branch_id:y,is_admin_scope:n}),W(!0)},[x,j.employees,j.branches,o,n]),R=c.useCallback(y=>{_({id:y.id,employee_id:y.employee_id,type:y.warning_type||y.type||"first_written_warning",title:y.title||"",description:y.description||"",severity:y.severity||"medium",status:y.status||"open",incident_date:y.incident_date||y.warning_date||"",follow_up_date:y.follow_up_date||"",witnesses:y.witnesses||"",action_taken:y.action_taken||y.action_to_take||"",pip_start_date:y.pip_start_date||"",pip_end_date:y.pip_end_date||"",pip_goals:y.pip_goals||"",branch_id:y.branch_id||void 0,is_admin_scope:y.is_admin_scope,warning_type:y.warning_type||y.type||"first_written_warning",warning_date:y.warning_date||y.incident_date||"",action_to_take:y.action_to_take||y.action_taken||"",employee_promise:y.employee_promise||"",remark:y.remark||y.notes||"",document_url:y.document_url||"",document_name:y.document_name||"",document_file:null}),W(!0)},[W]),E=c.useCallback(async y=>{y&&typeof y.preventDefault=="function"&&y.preventDefault();const A=y&&typeof y=="object"&&"employee_id"in y?y:k;return S.handleCreateRecord(A)},[S,k]);return{canManage:D,isSuperAdmin:n,userBranchName:o,activeBranchId:x,isPartnerBranchBlocked:h,records:j.records,employees:j.employees,branches:j.branches,loading:j.loading,selectedRecord:T,setSelectedRecord:F,showModal:N,setShowModal:W,saving:S.saving,newRecord:k,setNewRecord:_,activeTab:f.activeTab,setActiveTab:f.setActiveTab,handleSelectTab:f.handleSelectTab,totalCount:f.totalCount,filterType:f.filterType,setFilterType:f.setFilterType,filterStatus:f.filterStatus,setFilterStatus:f.setFilterStatus,filterSeverity:f.filterSeverity,setFilterSeverity:f.setFilterSeverity,filterScope:f.filterScope,setFilterScope:f.setFilterScope,searchQuery:f.searchQuery,setSearchQuery:f.setSearchQuery,filterDateOption:f.filterDateOption,setFilterDateOption:f.setFilterDateOption,startDate:f.startDate,setStartDate:f.setStartDate,endDate:f.endDate,setEndDate:f.setEndDate,viewMode:f.viewMode,setViewMode:f.setViewMode,pageSize:f.pageSize,setPageSize:f.setPageSize,page:f.page,setPage:f.setPage,warningCount:f.warningCount,openCount:f.openCount,pipCount:f.pipCount,criticalCount:f.criticalCount,resolvedCount:f.resolvedCount,overdueCount:f.overdueCount,filteredRecords:f.filteredRecords,totalPages:f.totalPages,pagedRecords:f.pagedRecords,handleCreateRecord:E,handleEditRecord:R,handleVoidRecord:S.handleVoidRecord,handleDeleteRecord:S.handleDeleteRecord,handleExportCSV:f.handleExportCSV,openCreateModal:g}}const re=c.memo(function({onOpenCreateModal:t,canManage:s=!1,canViewEmployees:r=!0,canViewChangeStatus:m=!0,canViewExits:n=!0,canViewWarnings:l=!0,canViewComplaints:p=!0}){const[o,i]=c.useState(!1),u=c.useRef(null);return c.useEffect(()=>{const d=h=>{u.current&&!u.current.contains(h.target)&&i(!1)};return o&&document.addEventListener("mousedown",d),()=>document.removeEventListener("mousedown",d)},[o]),e.jsxs("div",{className:"flex items-center justify-between pt-1 pb-3",children:[e.jsx("div",{className:"flex items-center gap-3",children:e.jsx("h1",{className:"text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight",children:"Warnings"})}),e.jsx("div",{className:"flex items-center gap-2",children:e.jsxs("div",{className:"relative",ref:u,children:[e.jsxs("button",{type:"button",onClick:()=>i(!o),className:"px-4 py-1.5 rounded-sm bg-[#1b62a5] hover:bg-[#154e85] text-white text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs",children:[e.jsx("span",{children:"Warnings"}),e.jsx("i",{className:`ri-arrow-down-s-line text-xs transition-transform duration-150 ${o?"rotate-180":""}`})]}),o&&e.jsxs("div",{onClick:d=>d.stopPropagation(),className:"absolute right-0 top-8 w-56 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100",children:[e.jsxs("div",{className:"py-0.5",children:[r&&e.jsxs(Y,{to:"/employees",onClick:()=>i(!1),className:"w-full text-left px-3.5 py-2 text-xs font-normal text-slate-700 dark:text-slate-200 hover:text-sky-600 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-team-line text-base text-slate-400 shrink-0 w-5 text-center"}),e.jsx("span",{children:"Employees"})]}),m&&e.jsxs(Y,{to:"/change-statuses",onClick:()=>i(!1),className:"w-full text-left px-3.5 py-2 text-xs font-normal text-slate-700 dark:text-slate-200 hover:text-sky-600 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-route-line text-base text-slate-400 shrink-0 w-5 text-center"}),e.jsx("span",{children:"Change Status"})]}),n&&e.jsxs(Y,{to:"/exit",onClick:()=>i(!1),className:"w-full text-left px-3.5 py-2 text-xs font-normal text-slate-700 dark:text-slate-200 hover:text-sky-600 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-user-unfollow-line text-base text-slate-400 shrink-0 w-5 text-center"}),e.jsx("span",{children:"Exits"})]}),e.jsxs(Y,{to:"/warnings",onClick:()=>i(!1),className:"w-full text-left px-3.5 py-2 text-xs font-semibold text-sky-600 bg-sky-50/70 dark:bg-sky-950/40 flex items-center gap-2.5 transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-error-warning-line text-base text-sky-600 shrink-0 w-5 text-center"}),e.jsx("span",{children:"Warnings"})]}),p&&e.jsxs(Y,{to:"/complaints",onClick:()=>i(!1),className:"w-full text-left px-3.5 py-2 text-xs font-normal text-slate-700 dark:text-slate-200 hover:text-sky-600 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-feedback-line text-base text-slate-400 shrink-0 w-5 text-center"}),e.jsx("span",{children:"Complaints/Suggestions"})]})]}),s&&e.jsx("div",{className:"border-t border-slate-100 dark:border-slate-700 pt-1 mt-1",children:e.jsxs("button",{type:"button",onClick:()=>{i(!1),t()},className:"w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer",children:[e.jsx("i",{className:"ri-add-circle-line text-sm text-[#1b62a5] shrink-0 w-5 text-center"}),e.jsx("span",{children:"Issue Warning / Log Incident"})]})})]})]})})]})}),oe=[{id:"all",label:"All Date"},{id:"today",label:"Today"},{id:"this_week",label:"This week"},{id:"last_week",label:"Last week"},{id:"this_month",label:"This month"},{id:"last_month",label:"Last month"},{id:"this_year",label:"This year"},{id:"last_year",label:"Last year"},{id:"custom",label:"Custom range"}],Fe=c.memo(function({filterDateOption:t,setFilterDateOption:s,startDate:r,setStartDate:m,endDate:n,setEndDate:l}){const[p,o]=c.useState(!1),[i,u]=c.useState(t),[d,h]=c.useState(r),[v,x]=c.useState(n),w=c.useRef(null);c.useEffect(()=>{function _(j){w.current&&!w.current.contains(j.target)&&o(!1)}return p&&document.addEventListener("mousedown",_),()=>document.removeEventListener("mousedown",_)},[p]);const D=()=>{u(t),h(r),x(n),o(!p)},T=_=>{u(_),_!=="custom"&&(s(_),m(""),l(""),o(!1))},F=()=>{s("custom"),m(d),l(v),o(!1)},N=()=>{u(t),h(r),x(n),o(!1)},W=()=>{const _=new Date().getFullYear();if(t==="custom")return r&&n?`${H(r)} - ${H(n)}`:r?`From ${H(r)}`:n?`Until ${H(n)}`:"Custom range";if(r&&n)return`${H(r)} - ${H(n)}`;if(t==="this_year")return`01/01/${_} - 31/12/${_}`;if(t==="last_year")return`01/01/${_-1} - 31/12/${_-1}`;const j=oe.find(f=>f.id===t);return j?j.label:`01/01/${_} - 31/12/${_}`},k=p||t!=="all";return e.jsxs("div",{className:"relative",ref:w,children:[e.jsxs("button",{type:"button",onClick:D,className:`px-3 py-1 text-xs rounded-full flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs font-medium border ${k?"bg-[#253C7D] text-white border-[#253C7D]":"bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`,children:[e.jsx("i",{className:`ri-calendar-line text-xs ${k?"text-white":"text-[#253C7D]"}`}),e.jsx("span",{children:W()}),e.jsx("i",{className:`ri-arrow-down-s-line text-xs ${k?"text-white/80":"text-slate-400"}`})]}),p&&e.jsxs("div",{onClick:_=>_.stopPropagation(),className:"absolute right-0 top-8 w-60 rounded-md bg-white border border-slate-200 shadow-xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1.5 text-xs font-sans",children:[oe.map(_=>{const j=i===_.id;return e.jsx("button",{type:"button",onClick:()=>T(_.id),className:`w-full text-left px-3 py-1.5 rounded text-xs transition-colors cursor-pointer block ${j?"bg-[#253C7D] text-white font-medium":"bg-gray-50 hover:bg-gray-100 text-gray-700"}`,children:_.label},_.id)}),i==="custom"&&e.jsxs("div",{className:"pt-2 pb-1 space-y-2 border-t border-slate-100 mt-1",children:[e.jsxs("div",{children:[e.jsx("label",{className:"text-[10px] text-slate-500 font-medium block mb-0.5",children:"Start Date"}),e.jsx(ae,{value:d,onChange:h,className:"w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:outline-none focus:border-[#253C7D]"})]}),e.jsxs("div",{children:[e.jsx("label",{className:"text-[10px] text-slate-500 font-medium block mb-0.5",children:"End Date"}),e.jsx(ae,{value:v,onChange:x,className:"w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:outline-none focus:border-[#253C7D]"})]}),e.jsxs("div",{className:"pt-2 flex items-center justify-end gap-1.5",children:[e.jsx("button",{type:"button",onClick:N,className:"px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium cursor-pointer",children:"Cancel"}),e.jsx("button",{type:"button",onClick:F,className:"px-3 py-1 rounded bg-[#253C7D] hover:bg-[#1E3066] text-white text-xs font-medium cursor-pointer transition-colors",children:"Apply"})]})]})]})]})}),We=c.memo(function({searchQuery:t,setSearchQuery:s,filterType:r,setFilterType:m,filterStatus:n,setFilterStatus:l,filterDateOption:p,setFilterDateOption:o,startDate:i,setStartDate:u,endDate:d,setEndDate:h,onExportCSV:v}){const[x,w]=c.useState(!1);return e.jsxs("div",{className:"flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 mb-3",children:[e.jsxs("div",{className:"flex items-center w-full md:w-72",children:[e.jsx("div",{className:"relative flex-1",children:e.jsx("input",{type:"text",placeholder:"Search...",value:t,onChange:D=>s(D.target.value),className:"w-full pl-3 pr-2 py-1.5 text-xs bg-white border border-r-0 border-slate-300 rounded-l focus:outline-none focus:border-[#253C7D] text-slate-800"})}),e.jsx("button",{type:"button",title:"Search",className:"px-3 py-1.5 bg-[#253C7D] hover:bg-[#1E3066] text-white border border-[#253C7D] rounded-r flex items-center justify-center cursor-pointer transition-colors shadow-2xs",children:e.jsx("i",{className:"ri-search-line text-xs"})})]}),e.jsxs("div",{className:"flex items-center gap-1.5 flex-wrap justify-end",children:[v&&e.jsxs("div",{className:"relative",children:[e.jsxs("button",{type:"button",onClick:()=>w(!x),className:"px-2.5 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs",children:[e.jsx("i",{className:"ri-download-2-line text-xs"}),e.jsx("span",{children:"Export"}),e.jsx("i",{className:"ri-arrow-down-s-line text-[10px] text-slate-400"})]}),x&&e.jsx("div",{className:"absolute right-0 top-7 w-36 bg-white border border-slate-200 rounded shadow-lg py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100",children:e.jsxs("button",{type:"button",onClick:()=>{w(!1),v()},className:"w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer",children:[e.jsx("i",{className:"ri-file-text-line text-[#253C7D] text-sm"}),e.jsx("span",{children:"CSV (.csv)"})]})})]}),e.jsxs("select",{value:r,onChange:D=>m(D.target.value),className:"px-3 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 cursor-pointer focus:outline-none focus:border-[#253C7D] shadow-2xs",children:[e.jsx("option",{value:"",children:"Warning Type"}),e.jsx("option",{value:"First Written",children:"First Written"}),e.jsx("option",{value:"Second Written",children:"Second Written"}),e.jsx("option",{value:"Final Warning",children:"Final Warning"}),e.jsx("option",{value:"Verbal",children:"Verbal"}),e.jsx("option",{value:"Instruction",children:"Instruction"}),e.jsx("option",{value:"Notice",children:"Notice"}),e.jsx("option",{value:"Suspense",children:"Suspense"})]}),e.jsx(Fe,{filterDateOption:p,setFilterDateOption:o,startDate:i,setStartDate:u,endDate:d,setEndDate:h}),e.jsxs("select",{value:n,onChange:D=>l(D.target.value),className:"px-3 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 cursor-pointer focus:outline-none focus:border-[#253C7D] shadow-2xs",children:[e.jsx("option",{value:"",children:"Status"}),e.jsx("option",{value:"Recorded",children:"Recorded"}),e.jsx("option",{value:"open",children:"Open"}),e.jsx("option",{value:"resolved",children:"Resolved"})]}),e.jsx("button",{type:"button",title:"Settings",className:"w-7 h-7 rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer shadow-2xs transition-colors",children:e.jsx("i",{className:"ri-settings-3-line text-xs"})})]})]})}),Pe=c.memo(function({isOpen:t,onClose:s,buttonRef:r,record:m,onView:n,onEdit:l,onVoid:p,onDelete:o}){const[i,u]=c.useState(null);return c.useEffect(()=>{if(t&&r.current){const d=r.current.getBoundingClientRect(),h=window.innerHeight-d.bottom,v=window.innerWidth-d.right;h<220&&d.top>200?u({bottom:window.innerHeight-d.top+6,right:Math.max(12,v)}):u({top:d.bottom+6,right:Math.max(12,v)})}},[t,r]),!t||!i?null:je.createPortal(e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"fixed inset-0 z-[9998] cursor-default",onClick:d=>{d.stopPropagation(),s()}}),e.jsxs("div",{style:{position:"fixed",top:i.top!==void 0?`${i.top}px`:void 0,bottom:i.bottom!==void 0?`${i.bottom}px`:void 0,right:`${i.right}px`},className:"w-60 bg-white border border-slate-200/95 rounded-md shadow-2xl py-1.5 z-[9999] animate-in fade-in zoom-in-95 duration-100 text-left text-neutral-700 font-sans select-none text-xs",onClick:d=>d.stopPropagation(),children:[e.jsxs("button",{type:"button",onClick:()=>{s(),n(m)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-eye-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"View this employee warning"})]}),l&&e.jsxs("button",{type:"button",onClick:()=>{s(),l(m)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-edit-box-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"Edit this employee warning"})]}),p&&e.jsxs("button",{type:"button",onClick:()=>{s(),p(m)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-file-reduce-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"Void this employee warning"})]}),o&&e.jsxs("button",{type:"button",onClick:()=>{s(),o(m)},className:"w-full px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors border-t border-slate-100",children:[e.jsx("i",{className:"ri-delete-bin-line text-sm text-rose-500 shrink-0"}),e.jsx("span",{children:"Delete this employee warning"})]})]})]}),document.body)}),Ae=c.memo(function({record:t,index:s,onSelectRecord:r,onEditRecord:m,onVoidRecord:n,onDeleteRecord:l}){var D,T;const[p,o]=c.useState(!1),i=c.useRef(null),u=t.employees,d=t.warning_type||t.type||"Warning",h=U(t.warning_date||t.incident_date),v=z(t.description),x=z(t.employee_promise),w=t.status==="voided"||t.status==="void";return e.jsxs("tr",{onClick:()=>r(t),className:"hover:bg-slate-50/70 transition-colors cursor-pointer group",children:[e.jsx("td",{className:"px-4 py-3 text-slate-500 font-semibold align-top",children:s}),e.jsx("td",{className:"px-4 py-3 font-semibold text-slate-800 whitespace-nowrap align-top",children:d}),e.jsx("td",{className:"px-4 py-3 text-slate-700 font-medium whitespace-nowrap align-top",children:h}),e.jsx("td",{className:"px-4 py-3 whitespace-nowrap align-top",children:e.jsxs("div",{className:"flex items-center gap-2.5",children:[u!=null&&u.avatar_url?e.jsx("img",{src:u.avatar_url,alt:"",className:"w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200"}):e.jsx("div",{className:"w-9 h-9 rounded-full bg-[#253C7D] text-white flex items-center justify-center text-xs font-black shrink-0",children:u&&(((D=u.last_name)==null?void 0:D[0])||((T=u.first_name)==null?void 0:T[0]))||"?"}),e.jsxs("div",{children:[e.jsx("p",{className:"font-bold text-slate-900 group-hover:text-[#253C7D] transition-colors leading-tight",children:u?O(u):"—"}),(u==null?void 0:u.employee_id)&&e.jsx("span",{className:"inline-block mt-0.5 font-mono text-[10px] font-bold px-1.5 py-0.2 rounded border border-slate-200 text-slate-600 bg-white",children:u.employee_id})]})]})}),e.jsx("td",{className:"px-4 py-3 max-w-xs align-top",children:e.jsx("div",{className:"text-slate-700 whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]",title:v,children:v})}),e.jsx("td",{className:"px-4 py-3 max-w-xs align-top",children:e.jsx("div",{className:"text-slate-700 whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]",title:x,children:x})}),e.jsx("td",{className:"px-4 py-3 text-center whitespace-nowrap align-top",children:w?e.jsx("span",{className:"inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200 text-slate-600",children:"Voided"}):e.jsx("span",{className:"inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#20B2AA] text-white",children:"Recorded"})}),e.jsxs("td",{className:"px-4 py-3 text-right whitespace-nowrap relative align-top",onClick:F=>F.stopPropagation(),children:[e.jsx("button",{ref:i,type:"button",onClick:()=>o(!p),className:`w-7 h-7 inline-flex items-center justify-center rounded cursor-pointer transition-colors ${p?"bg-[#253C7D] text-white border border-[#253C7D]":"border border-sky-500 text-sky-500 hover:bg-sky-50"}`,title:"Settings",children:e.jsx("i",{className:"ri-settings-3-line text-sm"})}),e.jsx(Pe,{isOpen:p,onClose:()=>o(!1),buttonRef:i,record:t,onView:r,onEdit:m,onVoid:n,onDelete:l})]})]})}),Me=c.memo(function({records:t,onSelectRecord:s,onEditRecord:r,onVoidRecord:m,onDeleteRecord:n}){return t.length===0?e.jsx("div",{className:"bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-400",children:"No warning records found"}):e.jsx("div",{className:"bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs font-sans",children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs border-collapse",children:[e.jsx("thead",{children:e.jsxs("tr",{className:"border-b border-slate-200 bg-slate-50/70 text-slate-700 font-bold text-xs",children:[e.jsx("th",{className:"px-4 py-3.5 w-14",children:"No."}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Warning Type"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsxs("div",{className:"leading-tight",children:[e.jsx("div",{children:"Warning"}),e.jsx("div",{children:"Date"})]}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Employee"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 min-w-[220px]",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Description of Violation"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 min-w-[220px]",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Employee Promise"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 text-center w-24 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center justify-center gap-1",children:[e.jsx("span",{children:"Status"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 text-right w-16"})]})}),e.jsx("tbody",{className:"divide-y divide-slate-100",children:t.map((l,p)=>e.jsx(Ae,{record:l,index:p+1,onSelectRecord:s,onEditRecord:r,onVoidRecord:m,onDeleteRecord:n},l.id))})]})})})}),Ie=c.memo(function({record:t}){var j,f,S,g,R,E,$,y,A,b;const[s,r]=c.useState(null),[m,n]=c.useState(!1);c.useEffect(()=>{if(!t.employee_id)return;let I=!0;return M.from("employees").select("*, branches(name), work_locations:default_work_location_id(name), manager:reports_to(first_name, last_name, role)").eq("id",t.employee_id).maybeSingle().then(({data:L})=>{I&&L&&r(L)}),()=>{I=!1}},[t.employee_id]);const l=s||t.employees,p=l?O(l):"—",o=(s==null?void 0:s.avatar_url)||((j=t.employees)==null?void 0:j.avatar_url),i=(s==null?void 0:s.employee_code)||(s==null?void 0:s.biometric_user_id)||((f=t.employees)==null?void 0:f.employee_id)||"3783",u=(s==null?void 0:s.position)||(s==null?void 0:s.role)||((S=t.employees)==null?void 0:S.role)||"Staff",d=u.toLowerCase().startsWith("staff")?u:`Staff, ${u}`,h=(s==null?void 0:s.department)||(s==null?void 0:s.division)||((g=t.employees)==null?void 0:g.department)||"General",v=(s==null?void 0:s.line_manager)||(s!=null&&s.manager?O(s.manager):"Unknown"),x=s!=null&&s.employment_type?s.employment_type.toUpperCase():"FULL-TIME",w=s!=null&&s.contract_type?s.contract_type.toUpperCase():"PERMANENT (UDC)",D=(s==null?void 0:s.site)||((R=s==null?void 0:s.work_locations)==null?void 0:R.name)||((E=s==null?void 0:s.branches)==null?void 0:E.name)||(($=t.branches)==null?void 0:$.name)||"8887",T=(s==null?void 0:s.join_date)||(s==null?void 0:s.start_date)||((y=t.employees)==null?void 0:y.join_date)||"2025-07-28",F=U(T),N=(s==null?void 0:s.contract_rate_currency)||"USD",W=(s==null?void 0:s.contract_rate_frequency)||"Monthly",k=m?String((s==null?void 0:s.basic_salary)||(s==null?void 0:s.contract_rate)||"500"):"*****",_=s!=null&&s.status&&s.status.toLowerCase()!=="active"?s.status.replace(/_/g," ").toUpperCase():"Employed";return e.jsxs("div",{className:"bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row items-start gap-6",children:[e.jsxs("div",{className:"w-16 flex flex-col items-center shrink-0 pt-0.5",children:[o?e.jsx("img",{src:o,alt:"",className:"w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover shrink-0 border border-slate-200",style:{width:64,height:64}}):e.jsx("div",{className:"w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#253C7D] text-white font-bold text-sm flex items-center justify-center shrink-0",style:{width:64,height:64},children:l?((A=l.last_name)==null?void 0:A[0])||((b=l.first_name)==null?void 0:b[0])||"E":"EM"}),e.jsx("span",{className:"mt-2 px-2.5 py-0.5 text-[10px] font-bold text-white bg-[#14b8a6] rounded shadow-2xs text-center whitespace-nowrap",children:_})]}),e.jsxs("div",{className:"flex-1 w-full",children:[e.jsx("h4",{className:"text-sm font-bold text-slate-800 mb-3",children:p}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-8 text-xs",children:[e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:i}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Employee Code"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:d}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Position"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700 uppercase",children:h}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Department"})]})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:v}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Supervisor"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:x}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Employee Type"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:w}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Contract Type"})]})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:D}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Site"})]}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center gap-1.5 flex-wrap",children:[e.jsxs("span",{className:"font-normal text-slate-700",children:[N," ",k]}),e.jsx("span",{className:"px-1.5 py-0.2 text-[9px] font-bold bg-[#3b82f6] text-white rounded",children:W}),e.jsx("span",{className:"px-1.5 py-0.2 text-[9px] font-bold bg-[#60a5fa] text-white rounded",children:"Gross"}),e.jsx("button",{type:"button",onClick:()=>n(!m),title:m?"Hide salary":"Show salary",className:"cursor-pointer text-slate-400 hover:text-slate-600 ml-0.5",children:e.jsx("i",{className:m?"ri-eye-off-line text-xs":"ri-eye-line text-xs"})})]}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal mt-0.5",children:"Rate"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:F}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Joining Date"})]})]})]})]})]})}),Le=c.memo(function({record:t}){const[s,r]=c.useState(!1),m=t.warning_type||t.type||"First Written",n=U(t.warning_date||t.incident_date),l=z(t.description),p=z(t.action_to_take||t.action_taken),o=z(t.employee_promise),i=(t.remark||t.notes||"").replace(/\[VOIDED\]/gi,"").trim();return e.jsxs("div",{className:"overflow-y-auto overflow-x-hidden p-6 space-y-7 flex-1 text-xs font-sans min-h-0 bg-white",children:[e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"EMPLOYEE INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsx(Ie,{record:t})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"WARNING INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsxs("div",{className:"space-y-3 text-xs",children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Warning Type"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:m})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Alert Day After Warning(day)"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:"7"})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Stop Alert After Alert Day(day)"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:"3"})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Warning Date"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:n})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Description of Violation"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:l})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Action to Be Taken"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:p})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Employee Promise"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:o})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Remark"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:i||""})]})]})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"ATTACHMENT INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0 pt-1",children:"Attachment"}),e.jsxs("div",{className:"flex-1 w-full space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-1 text-[11px] text-slate-400",children:[e.jsx("i",{className:"ri-upload-cloud-line"}),e.jsx("span",{children:"Drop file here or"}),e.jsx("span",{className:"text-sky-600 hover:underline cursor-pointer",children:"Browse"})]}),t.document_url?e.jsxs("div",{className:"w-full",children:[e.jsxs("div",{className:"flex items-center justify-between text-xs py-1",children:[e.jsxs("button",{type:"button",onClick:()=>r(!0),className:"flex items-center gap-2 group cursor-pointer text-left focus:outline-none",title:"Click to preview document",children:[e.jsx("span",{className:"w-6 h-6 border border-slate-800 group-hover:border-sky-600 rounded flex items-center justify-center text-slate-800 group-hover:text-sky-600 text-xs shrink-0 transition-colors",children:e.jsx("i",{className:"ri-image-line text-xs"})}),e.jsx("span",{className:"text-slate-700 group-hover:text-sky-600 underline font-medium truncate max-w-md transition-colors",children:t.document_name||"photo_2026-09-12_11-24-47.jpg"})]}),e.jsxs("div",{className:"flex items-center gap-3 text-slate-400 text-xs",children:[e.jsx("span",{children:"184 KB"}),e.jsx("i",{className:"ri-close-line cursor-pointer hover:text-slate-700 text-sm"})]})]}),e.jsx("div",{className:"w-full h-1 bg-[#22c55e] rounded-full mt-1"})]}):e.jsx("div",{className:"w-full",children:e.jsx("div",{className:"flex items-center justify-between text-xs py-1 text-slate-400",children:e.jsx("span",{className:"italic",children:"No file attached"})})})]})]})]}),s&&t.document_url&&e.jsx(me,{url:t.document_url,fileName:t.document_name||"Attachment Document",onClose:()=>r(!1)})]})}),Oe=c.memo(function({record:t,onClose:s,onDelete:r}){const[m,n]=c.useState(null);if(c.useEffect(()=>{if(!(t!=null&&t.employee_id))return;let i=!0;return M.from("employees").select("*, branches(name), work_locations:default_work_location_id(name), manager:reports_to(first_name, last_name, role)").eq("id",t.employee_id).maybeSingle().then(({data:u})=>{i&&u&&n(u)}),()=>{i=!1}},[t==null?void 0:t.employee_id]),!t)return null;const l=U(t.warning_date||t.incident_date),p=t.status==="voided"||t.status==="void"||t.remark&&t.remark.includes("[VOIDED]"),o=()=>{try{Se(t,m)}catch{window.print()}};return e.jsx("div",{className:"fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs overflow-y-auto",onClick:s,children:e.jsxs("div",{className:"bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 font-sans",onClick:i=>i.stopPropagation(),children:[e.jsxs("div",{className:"px-6 py-4 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between shrink-0",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"w-10 h-10 rounded-xl bg-[#253C7D] text-white flex items-center justify-center text-lg font-bold shadow-xs shrink-0",children:e.jsx("i",{className:"ri-file-warning-line"})}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("h3",{className:"text-base font-black text-slate-900",children:"Employee Warning Detail"}),p?e.jsx("span",{className:"px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-200 text-slate-700 border border-slate-300",children:"Voided"}):e.jsx("span",{className:"px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#20B2AA] text-white",children:"Recorded"})]}),e.jsxs("p",{className:"text-[11px] text-slate-500 font-medium mt-0.5",children:["Issued on ",l," • Recorded by ",t.created_by||"HR Admin"]})]})]}),e.jsx("button",{type:"button",onClick:s,className:"w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-close-line text-lg"})})]}),e.jsx(Le,{record:t}),e.jsxs("div",{className:"px-6 py-3.5 bg-slate-50/90 border-t border-slate-200 flex items-center justify-between shrink-0",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[r&&e.jsxs("button",{type:"button",onClick:()=>{window.confirm("Are you sure you want to delete this warning record?")&&(r(t),s())},className:"px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-delete-bin-line mr-1"}),"Delete"]}),e.jsxs("button",{type:"button",onClick:o,className:"px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs",children:[e.jsx("i",{className:"ri-printer-line text-slate-500"}),"Print / PDF"]})]}),e.jsx("button",{type:"button",onClick:s,className:"px-5 py-2 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer shadow-xs hover:opacity-95",style:{background:"#253C7D"},children:"Close"})]})]})})}),Ve=["Instruction","Verbal","First Written","Second Written","Final Warning","Notice","Suspense"];function ze(){const[a,t]=c.useState(Ve),[s,r]=c.useState(!0),m=c.useCallback(async()=>{try{r(!0);const{data:n,error:l}=await M.from("warning_types").select("id, name, status, display_order").eq("status","active").order("display_order",{ascending:!0}).order("name",{ascending:!0});if(l)console.warn("Could not load warning_types from database, using defaults:",l);else if(n&&n.length>0){const p=new Set,o=[];for(const i of n){const u=(i.name||"").trim(),d=u.toLowerCase();u&&!p.has(d)&&(p.add(d),o.push(u))}o.length>0&&t(o)}}catch(n){console.error("Error fetching warning type options:",n)}finally{r(!1)}},[]);return c.useEffect(()=>{m()},[m]),{options:a,loading:s,refreshOptions:m}}const Be=c.memo(function({employees:t,newRecord:s,handleFieldChange:r}){const m=c.useMemo(()=>{const l=[...t];return l.sort((p,o)=>{const i=ce(p.employee_id,o.employee_id);return i!==0?i:O(p).localeCompare(O(o))}),l},[t]),n=l=>{const p=l.target.value;r("employee_id",p);const o=t.find(i=>i.id===p);o!=null&&o.branch_id&&r("branch_id",o.branch_id)};return e.jsxs("div",{className:"space-y-4",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"EMPLOYEE INFO"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Employee ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsxs("div",{className:"w-full sm:w-[350px] relative",children:[e.jsxs("select",{required:!0,value:s.employee_id,onChange:n,className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 appearance-none pr-8 cursor-pointer",children:[e.jsx("option",{value:"",children:"Search..."}),m.map(l=>{const p=O(l),o=l.employee_id?`(${l.employee_id})`:"",i=l.role||l.department||"Staff";return e.jsxs("option",{value:l.id,children:[p," ",o," - ",i]},l.id)})]}),e.jsx("i",{className:"ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"})]})]})]})}),Ue=c.memo(function({newRecord:t,handleFieldChange:s}){return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Description of Violation ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(te,{value:t.description||"",onChange:r=>s("description",r),placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Action to Be Taken ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(te,{value:t.action_to_take||t.action_taken||"",onChange:r=>{s("action_to_take",r),s("action_taken",r)},placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Employee Promise ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(te,{value:t.employee_promise||"",onChange:r=>s("employee_promise",r),placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-4",children:[e.jsx("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:"Remark"}),e.jsx("div",{className:"w-full sm:w-[350px]",children:e.jsx("textarea",{rows:2,value:t.remark||t.notes||"",onChange:r=>{s("remark",r.target.value),s("notes",r.target.value)},placeholder:"Remark",className:"w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 transition-all resize-y"})})]})]})}),He=c.memo(function({newRecord:t,handleFieldChange:s}){const r=c.useRef(null),[m,n]=c.useState(!1),[l,p]=c.useState(null),o=i=>{i.preventDefault(),n(!1),i.dataTransfer.files&&i.dataTransfer.files[0]&&s("document_file",i.dataTransfer.files[0])};return e.jsxs("div",{className:"pt-2",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"ATTACHMENT INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-2 mb-6"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",children:[e.jsx("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:"Attachment"}),e.jsxs("div",{className:"flex-1 max-w-3xl",children:[e.jsx("input",{type:"file",ref:r,className:"hidden",onChange:i=>{i.target.files&&i.target.files[0]&&s("document_file",i.target.files[0])}}),e.jsxs("div",{onDragOver:i=>{i.preventDefault(),n(!0)},onDragLeave:()=>n(!1),onDrop:o,onClick:()=>{var i;return(i=r.current)==null?void 0:i.click()},className:`border border-dashed rounded px-4 py-2 text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 ${m?"border-sky-500 bg-sky-50/50":"border-slate-300 hover:border-slate-400 bg-white"}`,children:[e.jsx("i",{className:"ri-upload-cloud-line text-sm text-slate-400"}),e.jsx("span",{className:"text-slate-600",children:"Drop file here or"}),e.jsx("span",{className:"text-[#0284c7] font-semibold hover:underline",children:"Browse"}),t.document_file&&e.jsxs("span",{className:"ml-2 font-bold text-slate-800 flex items-center gap-1",children:[e.jsxs("button",{type:"button",onClick:i=>{i.stopPropagation();const u=URL.createObjectURL(t.document_file);p({url:u,name:t.document_file.name})},className:"text-slate-800 hover:text-sky-600 underline cursor-pointer",title:"Click to view file",children:["(",t.document_file.name,")"]}),e.jsx("button",{type:"button",onClick:i=>{i.stopPropagation(),s("document_file",void 0)},className:"text-rose-500 hover:text-rose-700 ml-0.5 cursor-pointer",title:"Remove file",children:e.jsx("i",{className:"ri-close-line"})})]}),!t.document_file&&t.document_url&&e.jsx("span",{className:"ml-2 font-bold text-slate-800 flex items-center gap-1",children:e.jsxs("button",{type:"button",onClick:i=>{i.stopPropagation(),p({url:t.document_url,name:t.document_name||"Attachment"})},className:"text-slate-800 hover:text-sky-600 underline cursor-pointer",title:"Click to view file",children:["(",t.document_name||"Attached File",")"]})})]})]})]}),l&&e.jsx(me,{url:l.url,fileName:l.name,onClose:()=>p(null)})]})}),qe=c.memo(function({onBack:t,employees:s,newRecord:r,setNewRecord:m,saving:n,onSubmit:l,activeBranchId:p}){const[o,i]=c.useState(!1),{options:u}=ze(),d=c.useCallback((h,v)=>{m(x=>({...x,[h]:v}))},[m]);return e.jsxs("div",{className:"min-h-screen bg-[#F8FAFC] pb-16 font-sans",children:[e.jsxs("div",{className:"bg-white border-b border-slate-200 px-6 py-3.5 mb-6 sticky top-0 z-30 flex items-center justify-between",children:[e.jsx("h1",{className:"text-xl font-medium text-slate-600 tracking-tight",children:r.id?"Edit Employee Warning":"Create Employee Warning"}),e.jsxs("button",{type:"button",onClick:t,className:"inline-flex items-center gap-1.5 px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium rounded transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-arrow-left-line text-sm"}),"Back"]})]}),e.jsx("div",{className:"max-w-6xl mx-auto px-4 sm:px-6",children:e.jsxs("form",{onSubmit:l,className:"bg-white border border-slate-200 rounded p-6 sm:p-8 space-y-6 shadow-2xs",children:[e.jsx(Be,{employees:s,newRecord:r,handleFieldChange:d,activeBranchId:p}),e.jsxs("div",{className:"pt-2",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"WARNING INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-2 mb-6"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-4",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Warning Type ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsxs("div",{className:"w-full sm:w-[350px] relative",children:[e.jsxs("select",{required:!0,value:r.warning_type||r.type,onChange:h=>{d("warning_type",h.target.value),d("type",h.target.value),r.title||d("title",`${h.target.value} Notice`)},className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 appearance-none pr-8 cursor-pointer",children:[e.jsx("option",{value:""}),u.map(h=>e.jsx("option",{value:h,children:h},h))]}),e.jsx("i",{className:"ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"})]})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Warning Date ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"w-full sm:w-[350px] relative",children:e.jsx(ae,{required:!0,value:r.warning_date||r.incident_date,onChange:h=>{d("warning_date",h),d("incident_date",h)},className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500"})})]}),e.jsx(Ue,{newRecord:r,handleFieldChange:d})]}),e.jsx(He,{newRecord:r,handleFieldChange:d}),e.jsxs("div",{className:"pt-4 flex items-center gap-2",children:[e.jsxs("div",{className:"relative inline-flex rounded",children:[e.jsxs("button",{type:"submit",disabled:n,className:"px-3.5 py-1.5 text-xs font-medium text-white bg-[#0284c7] hover:bg-sky-700 rounded-l flex items-center gap-1.5 cursor-pointer disabled:opacity-50",children:[e.jsx("i",{className:"ri-save-line text-sm"}),e.jsx("span",{children:n?"Saving...":"Save"})]}),e.jsx("button",{type:"button",onClick:()=>i(!o),disabled:n,className:"px-2 py-1.5 text-xs text-white bg-sky-700 hover:bg-sky-800 rounded-r border-l border-sky-500 cursor-pointer flex items-center",children:e.jsx("i",{className:"ri-arrow-down-s-fill text-xs"})}),o&&e.jsx("div",{className:"absolute left-0 bottom-full mb-1 w-36 bg-white border border-slate-200 rounded shadow-lg py-1 z-20 text-xs",children:e.jsx("button",{type:"submit",onClick:()=>i(!1),className:"w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700",children:"Save & Close"})})]}),e.jsxs("button",{type:"button",onClick:t,disabled:n,className:"px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 rounded transition-colors cursor-pointer flex items-center gap-1.5",children:[e.jsx("i",{className:"ri-close-line text-sm"}),e.jsx("span",{children:"Discard"})]})]})]})})]})}),Ye=c.memo(function({totalCount:t,pageSize:s,setPageSize:r,page:m,setPage:n,totalPages:l}){if(t===0)return null;const p=Math.min(m,l),o=(p-1)*s+1,i=Math.min(p*s,t),u=(d,h)=>{if(h<=7)return Array.from({length:h},(x,w)=>w+1);const v=[1];d>3&&v.push("...");for(let x=Math.max(2,d-1);x<=Math.min(h-1,d+1);x++)v.push(x);return d<h-2&&v.push("..."),v.push(h),v};return e.jsxs("div",{className:"flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs mt-6",children:[e.jsxs("div",{className:"flex items-center gap-3 flex-wrap",children:[e.jsxs("p",{className:"text-xs text-gray-500 font-medium",children:["Showing ",e.jsx("span",{className:"font-bold text-gray-900",children:o}),"–",e.jsx("span",{className:"font-bold text-gray-900",children:i})," of ",e.jsx("span",{className:"font-bold text-gray-900",children:t})," cases"]}),e.jsxs("div",{className:"flex items-center gap-1.5",children:[e.jsx("span",{className:"text-xs text-gray-400",children:"Per page"}),e.jsx("select",{value:s,onChange:d=>{r(Number(d.target.value)),n(1)},className:"px-2 py-1 border border-gray-200 rounded-lg text-xs bg-gray-50 font-bold text-gray-700 focus:outline-none focus:border-[#253C7D] cursor-pointer",children:[6,9,18,36].map(d=>e.jsx("option",{value:d,children:d},d))})]})]}),e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("button",{onClick:()=>n(d=>Math.max(1,d-1)),disabled:p===1,className:"w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-arrow-left-s-line"})}),u(p,l).map((d,h)=>d==="..."?e.jsx("span",{className:"w-8 h-8 flex items-center justify-center text-xs text-gray-400",children:"…"},`ellipsis-${h}`):e.jsx("button",{onClick:()=>n(d),className:`w-8 h-8 flex items-center justify-center rounded-xl text-xs font-bold transition-colors cursor-pointer ${d===p?"bg-[#253C7D] text-white shadow-xs":"text-gray-600 hover:bg-gray-100"}`,children:d},d)),e.jsx("button",{onClick:()=>n(d=>Math.min(l,d+1)),disabled:p===l,className:"w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-arrow-right-s-line"})})]})]})});function st(){const a=ye(),t=ve(),{can:s}=de(),r=s("employees"),m=s("change-statuses")||s("movements")||s("employees"),n=s("exit")||s("employees"),l=s("warnings")||s("disciplinary")||s("employees"),p=s("complaints")||s("feedback")||s("employees"),{canManage:o,isSuperAdmin:i,userBranchName:u,activeBranchId:d,isPartnerBranchBlocked:h,employees:v,branches:x,loading:w,selectedRecord:D,setSelectedRecord:T,showModal:F,setShowModal:N,saving:W,newRecord:k,setNewRecord:_,filterType:j,setFilterType:f,filterStatus:S,setFilterStatus:g,searchQuery:R,setSearchQuery:E,filterDateOption:$,setFilterDateOption:y,startDate:A,setStartDate:b,endDate:I,setEndDate:L,pageSize:B,setPageSize:P,page:K,setPage:G,filteredRecords:q,totalPages:Q,pagedRecords:J,handleCreateRecord:xe,handleEditRecord:pe,handleVoidRecord:ue,handleDeleteRecord:ne,openCreateModal:X,handleExportCSV:he}=Re();c.useEffect(()=>{a.pathname.endsWith("/create")&&!F&&X()},[a.pathname,F,X]);const ie=c.useCallback(()=>{N(!1),a.pathname.endsWith("/create")&&t("/disciplinary")},[a.pathname,t,N]);return w&&q.length===0?e.jsxs("div",{className:"min-h-screen flex flex-col items-center justify-center bg-[#F8F9FB] dark:bg-slate-900",children:[e.jsx("div",{className:"w-9 h-9 border-3 border-[#253C7D] border-t-transparent rounded-full animate-spin mb-3"}),e.jsx("p",{className:"text-xs font-semibold text-gray-500",children:"Loading warning records..."})]}):h?e.jsxs("div",{className:"min-h-screen bg-[#F8F9FB] dark:bg-slate-900 p-5 sm:p-7 lg:p-8 font-sans",children:[e.jsx(re,{canManage:!1,onOpenCreateModal:()=>{},canViewEmployees:r,canViewChangeStatus:m,canViewExits:n,canViewWarnings:l,canViewComplaints:p}),e.jsx(_e,{moduleName:"Employee Warnings",userBranchName:u,hasNoBranch:!1})]}):F?e.jsx(qe,{onBack:ie,employees:v,branches:x,newRecord:k,setNewRecord:_,saving:W,isSuperAdmin:i,activeBranchId:d,onSubmit:async Z=>{Z&&typeof Z.preventDefault=="function"&&Z.preventDefault(),await xe(k)&&ie()}}):e.jsxs("div",{className:"min-h-screen bg-[#F8F9FB] dark:bg-slate-900 p-5 sm:p-7 lg:p-8 font-sans",children:[e.jsx(re,{canManage:o,onOpenCreateModal:X,canViewEmployees:r,canViewChangeStatus:m,canViewExits:n,canViewWarnings:l,canViewComplaints:p}),e.jsxs("div",{className:"bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-4 shadow-2xs",children:[e.jsx(We,{searchQuery:R,setSearchQuery:E,filterType:j,setFilterType:f,filterStatus:S,setFilterStatus:g,filterDateOption:$,setFilterDateOption:y,startDate:A,setStartDate:b,endDate:I,setEndDate:L,onExportCSV:he}),e.jsx(Me,{records:J,onSelectRecord:T,onEditRecord:o?pe:void 0,onVoidRecord:o?ue:void 0,onDeleteRecord:o?ne:void 0}),q.length>0&&e.jsx("div",{className:"pt-2",children:e.jsx(Ye,{totalCount:q.length,pageSize:B,setPageSize:P,page:K,setPage:G,totalPages:Q})})]}),e.jsx(Oe,{record:D,onClose:()=>T(null),onDelete:o?ne:void 0})]})}export{st as default};

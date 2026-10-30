import{s as M,w as oe,m as O,o as V,u as ge,a as ce,b as be,C as ye,j as e,n as H}from"./index-DoeFnHC9.js";import{r as d,L as ve,e as de,c as we,u as je}from"./vendor-react-ALjK6L1M.js";import{l as Z}from"./audit-cL_1WWOS.js";import{a as _e}from"./s3-storage-BKU4eHiE.js";import{D as se}from"./DatePickerDMY-Ja-N1ips.js";import{f as U,a as z,W as me,R as ee}from"./RichTextEditor-DNuzJAU1.js";import{P as Ne}from"./PartnerBranchPrivacyShield-DW_Lavzd.js";import"./vendor-supabase-Bgrz_8bZ.js";const ke=i=>!!i.follow_up_date&&i.status!=="resolved"&&i.status!=="closed"&&new Date(i.follow_up_date+"T00:00:00")<new Date,ie={employee_id:"",type:"verbal_warning",title:"",description:"",severity:"medium",status:"open",incident_date:new Date().toISOString().split("T")[0],follow_up_date:"",witnesses:"",action_taken:"",pip_start_date:"",pip_end_date:"",pip_goals:"",warning_type:"first_written_warning",warning_date:new Date().toISOString().split("T")[0],action_to_take:"",employee_promise:"",remark:"",document_url:"",document_name:"",document_file:null};function Ce({targetBranch:i,isPartnerBranchBlocked:t,isLeader:s,isSuperAdmin:l,myEmployeeId:c}){const[a,n]=d.useState([]),[m,o]=d.useState([]),[r,u]=d.useState([]),[p,y]=d.useState(!0),v=d.useCallback(async()=>{y(!0);try{const{data:x}=await M.from("branches").select("id, name").is("deleted_at",null).order("name");u(x||[]);const{data:R,error:C}=await M.from("employees").select("id, first_name, last_name, display_name, full_name, kh_name, department, role, position, avatar_url, branch_id, biometric_user_id, employee_code, status, branches(id, name)").is("deleted_at",null).order("first_name",{ascending:!0}).limit(2e3);C&&console.warn("Disciplinary employees query error:",C);const N=(R||[]).map(f=>{var T,$;const F=((T=f.display_name)==null?void 0:T.trim())||(($=f.full_name)==null?void 0:$.trim())||`${f.last_name||""} ${f.first_name||""}`.trim()||"Employee";return{id:f.id,first_name:f.first_name,last_name:f.last_name,display_name:f.display_name,full_name:F,kh_name:f.kh_name,department:f.department||"General",role:f.position||f.role||"Staff",avatar_url:f.avatar_url,branch_id:f.branch_id,employee_id:f.biometric_user_id||f.employee_code||f.id.substring(0,8).toUpperCase(),branches:Array.isArray(f.branches)?f.branches[0]:f.branches}});N.sort((f,F)=>{const T=oe(f.employee_id,F.employee_id);return T!==0?T:`${f.last_name} ${f.first_name}`.localeCompare(`${F.last_name} ${F.first_name}`)}),o(N);const W=N.map(f=>f.id);let D=[],w=M.from("disciplinary_records").select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))").is("deleted_at",null);if(!l)if(s&&i&&i!=="all")w=w.or(`branch_id.is.null,branch_id.eq.${i}`);else{const f=c||W[0];f&&(w=w.eq("employee_id",f))}const{data:h,error:E}=await w.order("created_at",{ascending:!1});if(E){console.warn("Scoped disciplinary query fallback:",E);const{data:f}=await M.from("disciplinary_records").select("*, employees(id, first_name, last_name, department, role, avatar_url, branch_id, biometric_user_id, branches(id, name))").is("deleted_at",null).order("created_at",{ascending:!1}),F=f||[];i&&i!=="all"&&!l?D=F.filter(T=>{var $;return!T.branch_id||T.branch_id===i||(($=T.employees)==null?void 0:$.branch_id)===i}):D=F}else D=h||[];n(D)}catch(x){console.error("Failed to load disciplinary data:",x)}finally{y(!1)}},[i,s,l,c]);return d.useEffect(()=>{v()},[v]),{records:a,setRecords:n,employees:m,branches:r,loading:p,fetchData:v}}function De(i){const t=["Employee ID","Employee","Department","Role","Warning / Case Title","Warning Type","Severity","Status","Warning Date","Follow Up Date","Description of Warning","Action to Take","Employee Promise","Remark","Attachment URL","Logged By","Resolution Date"],s=i.map(n=>{var p,y,v,x;const m=((p=n.employees)==null?void 0:p.employee_id)||((y=n.employee_id)==null?void 0:y.substring(0,8))||"",o=n.employees?O(n.employees):"",r=((v=n.employees)==null?void 0:v.department)||"",u=((x=n.employees)==null?void 0:x.role)||"";return[`"${m}"`,`"${o.replace(/"/g,'""')}"`,`"${r.replace(/"/g,'""')}"`,`"${u.replace(/"/g,'""')}"`,`"${n.title.replace(/"/g,'""')}"`,`"${n.warning_type||n.type}"`,`"${n.severity}"`,`"${n.status}"`,`"${n.warning_date||n.incident_date||""}"`,`"${n.follow_up_date||""}"`,`"${(n.description||"").replace(/"/g,'""')}"`,`"${(n.action_to_take||n.action_taken||"").replace(/"/g,'""')}"`,`"${(n.employee_promise||"").replace(/"/g,'""')}"`,`"${(n.remark||n.notes||"").replace(/"/g,'""')}"`,`"${(n.document_url||"").replace(/"/g,'""')}"`,`"${n.created_by||""}"`,`"${n.resolved_at||""}"`].join(",")}),l="data:text/csv;charset=utf-8,"+[t.join(","),...s].join(`
`),c=encodeURI(l),a=document.createElement("a");return a.setAttribute("href",c),a.setAttribute("download",`disciplinary_records_${new Date().toISOString().slice(0,10)}.csv`),document.body.appendChild(a),a.click(),document.body.removeChild(a),!0}function S(i){return i?String(i).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"):""}function Se(i,t){var E,f,F,T,$,b,A,g;const s=t||i.employees,l=s?O(s):"Sin Thearith",c=(t==null?void 0:t.employee_code)||(t==null?void 0:t.biometric_user_id)||((E=i.employees)==null?void 0:E.employee_id)||"3783",a=(t==null?void 0:t.avatar_url)||((f=i.employees)==null?void 0:f.avatar_url),n=(t==null?void 0:t.position)||(t==null?void 0:t.role)||((F=i.employees)==null?void 0:F.role)||"Staff",m=n.toLowerCase().startsWith("staff")?n:`Staff, ${n}`,o=(t==null?void 0:t.department)||(t==null?void 0:t.division)||((T=i.employees)==null?void 0:T.department)||"PROCESSING CENTER",r=(t==null?void 0:t.line_manager)||(t!=null&&t.manager?O(t.manager):"Unknown"),u=t!=null&&t.employment_type?t.employment_type.toUpperCase():"FULL-TIME",p=t!=null&&t.contract_type?t.contract_type.toUpperCase():"PERMANENT (UDC)",y=(t==null?void 0:t.site)||(($=t==null?void 0:t.work_locations)==null?void 0:$.name)||((b=t==null?void 0:t.branches)==null?void 0:b.name)||((A=i.branches)==null?void 0:A.name)||"8887",v=(t==null?void 0:t.join_date)||(t==null?void 0:t.start_date)||((g=i.employees)==null?void 0:g.join_date)||"2025-07-28",x=U(v),j=(t==null?void 0:t.contract_rate_currency)||"USD",R=(t==null?void 0:t.contract_rate_frequency)||"Monthly",C=i.warning_type||i.type||"First Written",k=U(i.warning_date||i.incident_date),N=U(i.warning_date||i.incident_date||i.created_at),W=z(i.description),D=z(i.action_to_take||i.action_taken),_=z(i.employee_promise),w=(i.remark||i.notes||"").replace(/\[VOIDED\]/gi,"").trim(),h=i.status==="voided"||i.status==="void"||i.remark&&i.remark.includes("[VOIDED]");return`<!DOCTYPE html>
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
      <strong>Employee Warning Record</strong> &bull; ${S(l)} (${S(c)})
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
        <div class="doc-title">${S(y)}</div>
        <div class="doc-subtitle">EMPLOYEE WARNING RECORD / លិខិតកត់ត្រាការព្រមានបុគ្គលិក</div>
      </div>
      <div class="doc-ref">
        <div><strong>Doc Ref / លេខយោង:</strong> WRN-${S(i.id.slice(0,8).toUpperCase())}</div>
        <div><strong>Date / កាលបរិច្ឆេទ:</strong> ${S(N)}</div>
        <div><strong>Status / ស្ថានភាព:</strong> ${h?'<span style="color: #64748b; font-weight: 800;">VOIDED</span>':'<span style="color: #0d9488; font-weight: 800;">RECORDED</span>'}</div>
      </div>
    </div>

    <!-- 1. EMPLOYEE INFO -->
    <div class="section-header">EMPLOYEE INFO / ព័ត៌មានបុគ្គលិក</div>
    <div class="section-divider"></div>

    <div class="emp-card">
      <div class="avatar-box">
        ${a?`<img src="${S(a)}" alt="" class="avatar-img" />`:`<div class="avatar-img" style="background:#253C7D;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:16px;">${S(s?s.first_name[0]+s.last_name[0]:"ST")}</div>`}
        <span class="badge-employed">Employed</span>
      </div>

      <div style="flex:1;">
        <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:12px;">${S(l)}</div>

        <div class="emp-info-grid">
          <!-- Col 1 -->
          <div>
            <div class="info-val">${S(c)}</div>
            <div class="info-lbl">Employee Code / លេខកូដបុគ្គលិក</div>
            <div style="height:10px;"></div>
            <div class="info-val">${S(m)}</div>
            <div class="info-lbl">Position / មុខតំណែង</div>
            <div style="height:10px;"></div>
            <div class="info-val" style="text-transform:uppercase;">${S(o)}</div>
            <div class="info-lbl">Department / នាយកដ្ឋាន</div>
          </div>

          <!-- Col 2 -->
          <div>
            <div class="info-val">${S(r)}</div>
            <div class="info-lbl">Supervisor / អ្នកគ្រប់គ្រង</div>
            <div style="height:10px;"></div>
            <div class="info-val">${S(u)}</div>
            <div class="info-lbl">Employee Type / ប្រភេទបុគ្គលិក</div>
            <div style="height:10px;"></div>
            <div class="info-val">${S(p)}</div>
            <div class="info-lbl">Contract Type / ប្រភេទកិច្ចសន្យា</div>
          </div>

          <!-- Col 3 -->
          <div>
            <div class="info-val">${S(y)}</div>
            <div class="info-lbl">Site / ទីតាំងការងារ</div>
            <div style="height:10px;"></div>
            <div class="info-val">
              ${S(j)} *****
              <span class="rate-pill">${S(R)}</span>
              <span class="gross-pill">Gross</span>
            </div>
            <div class="info-lbl">Rate / ប្រាក់បៀវត្ស</div>
            <div style="height:10px;"></div>
            <div class="info-val">${S(x)}</div>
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
        <td class="kv-val">${S(C)}</td>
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
        <td class="kv-val">${S(k)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Description of Violation / ការពិពណ៌នាកំហុសឆ្គង</td>
        <td class="kv-val" style="white-space:pre-line;">${S(W)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Action to Be Taken / វិធានការត្រូវអនុវត្ត</td>
        <td class="kv-val" style="white-space:pre-line;">${S(D)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Employee Promise / ការសន្យារបស់បុគ្គលិក</td>
        <td class="kv-val" style="white-space:pre-line;">${S(_)}</td>
      </tr>
      <tr>
        <td class="kv-lbl">Remark / សម្គាល់ផ្សេងៗ</td>
        <td class="kv-val" style="white-space:pre-line;">${S(w||"—")}</td>
      </tr>
    </table>

    <!-- 3. ATTACHMENT INFO -->
    <div class="section-header">ATTACHMENT INFO / ឯកសារភ្ជាប់</div>
    <div class="section-divider"></div>

    <div class="attachment-row">
      <div class="attachment-lbl">Attachment / ឯកសារភ្ជាប់</div>
      <div class="file-bar">
        <span>📄 ${S(i.document_name||(i.document_url?"photo_2026-09-12_11-24-47.jpg":"No attachment uploaded"))}</span>
        ${i.document_url?"<span>184 KB</span>":""}
      </div>
    </div>

    <!-- Signatures -->
    <div class="signatures-block">
      <div>
        <div class="sig-line">${S(l)}</div>
        <div class="sig-role">Employee Signature / ហត្ថលេខាបុគ្គលិក</div>
      </div>
      <div>
        <div class="sig-line">${S(r!=="Unknown"?r:i.created_by||"Issuing Manager")}</div>
        <div class="sig-role">Issuing Supervisor / ហត្ថលេខាអ្នកគ្រប់គ្រង</div>
      </div>
      <div>
        <div class="sig-line">Human Resources / ធនធានមនុស្ស</div>
        <div class="sig-role">HR Representative / តំណាងផ្នែកធនធានមនុស្ស</div>
      </div>
    </div>
  </div>
</body>
</html>`}function Ee(i,t){if(!i)return!1;try{const c=Se(i,t).replace("</body>",`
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
    </body>`),a=new Blob([c],{type:"text/html;charset=utf-8"}),n=URL.createObjectURL(a),m=window.open(n,"_blank");if(m)return m.focus(),!0}catch(s){console.warn("Failed to open PDF window:",s)}return!1}function te(i){if(!i||i==="-"||i==="—")return null;const t=i.trim(),s=t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);if(s){const[,c,a,n]=s,m=new Date(Number(n),Number(a)-1,Number(c));if(!isNaN(m.getTime()))return m}const l=new Date(t);return isNaN(l.getTime())?null:l}function Te(i,t,s,l){if(!t||t==="all")return!0;const c=te(i.warning_date||i.incident_date||i.created_at);if(!c)return!1;const a=new Date,n=new Date(a.getFullYear(),a.getMonth(),a.getDate()),m=new Date(a.getFullYear(),a.getMonth(),a.getDate(),23,59,59,999);if(t==="today")return c>=n&&c<=m;if(t==="this_week"){const o=n.getDay(),r=new Date(n);r.setDate(n.getDate()-(o===0?6:o-1));const u=new Date(r);return u.setDate(r.getDate()+6),u.setHours(23,59,59,999),c>=r&&c<=u}if(t==="last_week"){const o=n.getDay(),r=new Date(n);r.setDate(n.getDate()-(o===0?6:o-1));const u=new Date(r);u.setDate(r.getDate()-7);const p=new Date(u);return p.setDate(u.getDate()+6),p.setHours(23,59,59,999),c>=u&&c<=p}if(t==="this_month"){const o=new Date(a.getFullYear(),a.getMonth(),1),r=new Date(a.getFullYear(),a.getMonth()+1,0,23,59,59,999);return c>=o&&c<=r}if(t==="last_month"){const o=new Date(a.getFullYear(),a.getMonth()-1,1),r=new Date(a.getFullYear(),a.getMonth(),0,23,59,59,999);return c>=o&&c<=r}if(t==="this_year"){const o=new Date(a.getFullYear(),0,1),r=new Date(a.getFullYear(),11,31,23,59,59,999);return c>=o&&c<=r}if(t==="last_year"){const o=new Date(a.getFullYear()-1,0,1),r=new Date(a.getFullYear()-1,11,31,23,59,59,999);return c>=o&&c<=r}if(t==="custom"){if(s){const o=te(s);if(o&&(o.setHours(0,0,0,0),c<o))return!1}if(l){const o=te(l);if(o&&(o.setHours(23,59,59,999),c>o))return!1}return!0}return!0}function $e(i){const[t,s]=d.useState("all"),[l,c]=d.useState(""),[a,n]=d.useState(""),[m,o]=d.useState(""),[r,u]=d.useState("all"),[p,y]=d.useState(""),[v,x]=d.useState("cards"),[j,R]=d.useState("this_year"),[C,k]=d.useState(""),[N,W]=d.useState(""),[D,_]=d.useState(9),[w,h]=d.useState(1),E=d.useMemo(()=>i.filter(g=>r==="admin"?!g.branch_id:r==="branch"?!!g.branch_id:!0),[i,r]),f=d.useMemo(()=>E.filter(g=>{var I,L,B;if(t==="warnings"){const P=(g.warning_type||g.type||"").toLowerCase();if(!P.includes("warning")&&!P.includes("show_cause"))return!1}if(t==="open"&&g.status!=="open"&&g.status!=="in_progress"||t==="pip"&&g.type!=="pip"||t==="critical"&&g.severity!=="critical"&&g.severity!=="high"||t==="resolved"&&g.status!=="resolved"&&g.status!=="closed"||l&&g.type!==l&&g.warning_type!==l)return!1;if(a){if(a==="open"){if(g.status!=="open"&&g.status!=="in_progress")return!1}else if(a==="resolved"){if(g.status!=="resolved"&&g.status!=="closed")return!1}else if(g.status!==a)return!1}if(m&&g.severity!==m||!Te(g,j,C,N))return!1;if(p){const P=p.toLowerCase(),Y=`${((I=g.employees)==null?void 0:I.last_name)||""} ${((L=g.employees)==null?void 0:L.first_name)||""}`.toLowerCase(),K=(((B=g.employees)==null?void 0:B.employee_id)||g.employee_id||"").toLowerCase(),q=(g.title||"").toLowerCase(),G=(g.description||"").toLowerCase(),Q=(g.employee_promise||"").toLowerCase();if(!Y.includes(P)&&!K.includes(P)&&!q.includes(P)&&!G.includes(P)&&!Q.includes(P))return!1}return!0}),[E,t,l,a,m,p,j,C,N]),F=Math.max(1,Math.ceil(f.length/D)),T=Math.min(w,F),$=d.useMemo(()=>f.slice((T-1)*D,T*D),[f,T,D]),b=d.useCallback(g=>{s(g),n(""),c(""),o(""),h(1)},[]);d.useEffect(()=>{h(1)},[p,l,a,m,r,t,j,C,N]);const A=d.useCallback(()=>{De(f)},[f]);return{activeTab:t,setActiveTab:s,handleSelectTab:b,totalCount:E.length,filterType:l,setFilterType:c,filterStatus:a,setFilterStatus:n,filterSeverity:m,setFilterSeverity:o,filterScope:r,setFilterScope:u,searchQuery:p,setSearchQuery:y,filterDateOption:j,setFilterDateOption:R,startDate:C,setStartDate:k,endDate:N,setEndDate:W,viewMode:v,setViewMode:x,pageSize:D,setPageSize:_,page:w,setPage:h,warningCount:i.length,openCount:i.filter(g=>g.status==="open"||g.status==="in_progress").length,pipCount:i.filter(g=>g.type==="pip").length,criticalCount:i.filter(g=>g.severity==="critical"||g.severity==="high").length,resolvedCount:i.filter(g=>g.status==="resolved"||g.status==="closed").length,overdueCount:i.filter(g=>ke(g)).length,filteredRecords:f,totalPages:F,pagedRecords:$,handleExportCSV:A}}function Re({actorName:i,roleName:t,isSuperAdmin:s,targetBranch:l,employees:c,fetchData:a,setSelectedRecord:n,selectedRecord:m,setShowModal:o}){const[r,u]=d.useState(!1),p=d.useCallback(async x=>{var k;const j=x.warning_type||x.type||"first_written_warning",R=x.warning_date||x.incident_date||new Date().toISOString().slice(0,10),C=((k=x.title)==null?void 0:k.trim())||`${j.replace(/_/g," ").replace(/\b\w/g,N=>N.toUpperCase())} - ${R}`;if(!x.employee_id)return V("Validation Error","Please select an employee.","error"),!1;u(!0);try{const N=c.find($=>$.id===x.employee_id),W=s?x.is_admin_scope?null:x.branch_id||(N==null?void 0:N.branch_id)||l:l||(N==null?void 0:N.branch_id)||null;let D=x.document_url||null,_=x.document_name||null;if(x.document_file)try{const $=await _e(x.document_file,"disciplinary/warnings");D=$.url,_=$.name}catch($){console.error("Warning attachment upload to AWS S3 failed:",$),V("Attachment Error","Failed to upload document file to AWS S3.","error")}const w=x.action_to_take||x.action_taken||null,h=x.remark||x.notes||null,E=!!x.id,f={employee_id:x.employee_id,type:j,severity:x.severity||"medium",title:C,description:x.description||null,action_taken:w,incident_date:R,follow_up_date:x.follow_up_date||null,branch_id:W,warning_type:j,warning_date:R,action_to_take:w,employee_promise:x.employee_promise||null,remark:h,document_url:D,document_name:_};E||(f.status="open",f.created_by=i);const F=E?M.from("disciplinary_records").update(f).eq("id",x.id):M.from("disciplinary_records").insert(f),{error:T}=await F;if(T)throw T;return V(E?"Record Updated":"Record Created",`Disciplinary record for ${(N==null?void 0:N.first_name)||"Employee"} saved.`,"success"),await Z({module:"disciplinary",action:E?"updated":"created",entityType:"disciplinary_record",actorName:i,actorRole:t,description:`${E?"Updated":"Created"} warning: "${C}"`}),o(!1),await a(),!0}catch(N){return V("Error",N.message||"Failed to save record","error"),!1}finally{u(!1)}},[i,t,s,l,c,a,o]),y=d.useCallback(async x=>{if(confirm("Are you sure you want to void this employee warning?"))try{const{error:j}=await M.from("disciplinary_records").update({status:"voided"}).eq("id",x.id);j&&await M.from("disciplinary_records").update({status:"closed",remark:`${x.remark||""} [VOIDED]`.trim()}).eq("id",x.id),V("Warning Voided","Employee warning has been voided.","success"),await Z({module:"disciplinary",action:"updated",entityType:"disciplinary_record",entityId:x.id,actorName:i,actorRole:t,description:`Voided employee warning: "${x.title||x.warning_type}"`}),await a()}catch(j){V("Error",j.message||"Failed to void warning","error")}},[i,t,a]),v=d.useCallback(async x=>{if(confirm("Are you sure you want to delete this employee warning?"))try{const{error:j}=await M.from("disciplinary_records").update({deleted_at:new Date().toISOString(),deleted_by:i}).eq("id",x.id);if(j)throw j;V("Record Deleted",`Warning "${x.title||x.warning_type}" deleted.`,"success"),await Z({module:"disciplinary",action:"deleted",entityType:"disciplinary_record",entityId:x.id,actorName:i,actorRole:t,description:`Deleted employee warning: "${x.title||x.warning_type}"`}),n(null),await a()}catch(j){V("Error",j.message||"Failed to delete record","error")}},[i,t,n,a]);return{saving:r,handleCreateRecord:p,handleVoidRecord:y,handleDeleteRecord:v}}function Fe(){var $;const{user:i}=ge(),t=(($=i==null?void 0:i.user_metadata)==null?void 0:$.display_name)||(i==null?void 0:i.email)||"Unknown",{role:s,isAdmin:l}=ce(),c=(s==null?void 0:s.name)||"Staff",{isSuperAdmin:a,isBranchAdmin:n,userBranchId:m,userBranchName:o,targetBranch:r,selectedBranchId:u,effectiveBranchId:p,isPartnerBranchBlocked:y}=be(),{employee:v}=ye(),x=(r&&r!=="all"?r:null)||(u&&u!=="all"&&!u.startsWith("site:")?u:null)||p||m||null,j=(a||n||l||/manager|lead|head|admin|ceo|director|chief|president|officer/i.test(((s==null?void 0:s.name)||"").toLowerCase()))&&!y,R=j,[C,k]=d.useState(null),[N,W]=d.useState(!1),[D,_]=d.useState(ie),w=Ce({targetBranch:x,isPartnerBranchBlocked:y,isLeader:j,isSuperAdmin:a,myEmployeeId:v==null?void 0:v.id}),h=$e(w.records),E=Re({actorName:t,roleName:c,isSuperAdmin:a,targetBranch:r,employees:w.employees,fetchData:w.fetchData,setSelectedRecord:k,selectedRecord:C,setShowModal:W}),f=d.useCallback(()=>{var I,L,B;const b=x||((I=w.branches.find(P=>P.name===o))==null?void 0:I.id)||((L=w.branches[0])==null?void 0:L.id)||"",g=((B=w.employees.filter(P=>!b||P.branch_id===b)[0])==null?void 0:B.id)||"";_({...ie,employee_id:g,branch_id:b,is_admin_scope:a}),W(!0)},[x,w.employees,w.branches,o,a]),F=d.useCallback(b=>{_({id:b.id,employee_id:b.employee_id,type:b.warning_type||b.type||"first_written_warning",title:b.title||"",description:b.description||"",severity:b.severity||"medium",status:b.status||"open",incident_date:b.incident_date||b.warning_date||"",follow_up_date:b.follow_up_date||"",witnesses:b.witnesses||"",action_taken:b.action_taken||b.action_to_take||"",pip_start_date:b.pip_start_date||"",pip_end_date:b.pip_end_date||"",pip_goals:b.pip_goals||"",branch_id:b.branch_id||void 0,is_admin_scope:b.is_admin_scope,warning_type:b.warning_type||b.type||"first_written_warning",warning_date:b.warning_date||b.incident_date||"",action_to_take:b.action_to_take||b.action_taken||"",employee_promise:b.employee_promise||"",remark:b.remark||b.notes||"",document_url:b.document_url||"",document_name:b.document_name||"",document_file:null}),W(!0)},[W]),T=d.useCallback(async b=>{b&&typeof b.preventDefault=="function"&&b.preventDefault();const A=b&&typeof b=="object"&&"employee_id"in b?b:D;return E.handleCreateRecord(A)},[E,D]);return{canManage:R,isSuperAdmin:a,userBranchName:o,activeBranchId:x,isPartnerBranchBlocked:y,records:w.records,employees:w.employees,branches:w.branches,loading:w.loading,selectedRecord:C,setSelectedRecord:k,showModal:N,setShowModal:W,saving:E.saving,newRecord:D,setNewRecord:_,activeTab:h.activeTab,setActiveTab:h.setActiveTab,handleSelectTab:h.handleSelectTab,totalCount:h.totalCount,filterType:h.filterType,setFilterType:h.setFilterType,filterStatus:h.filterStatus,setFilterStatus:h.setFilterStatus,filterSeverity:h.filterSeverity,setFilterSeverity:h.setFilterSeverity,filterScope:h.filterScope,setFilterScope:h.setFilterScope,searchQuery:h.searchQuery,setSearchQuery:h.setSearchQuery,filterDateOption:h.filterDateOption,setFilterDateOption:h.setFilterDateOption,startDate:h.startDate,setStartDate:h.setStartDate,endDate:h.endDate,setEndDate:h.setEndDate,viewMode:h.viewMode,setViewMode:h.setViewMode,pageSize:h.pageSize,setPageSize:h.setPageSize,page:h.page,setPage:h.setPage,warningCount:h.warningCount,openCount:h.openCount,pipCount:h.pipCount,criticalCount:h.criticalCount,resolvedCount:h.resolvedCount,overdueCount:h.overdueCount,filteredRecords:h.filteredRecords,totalPages:h.totalPages,pagedRecords:h.pagedRecords,handleCreateRecord:T,handleEditRecord:F,handleVoidRecord:E.handleVoidRecord,handleDeleteRecord:E.handleDeleteRecord,handleExportCSV:h.handleExportCSV,openCreateModal:f}}const le=d.memo(function({onOpenCreateModal:t,canManage:s=!1}){const[l,c]=d.useState(!1),a=d.useRef(null);return d.useEffect(()=>{const n=m=>{a.current&&!a.current.contains(m.target)&&c(!1)};return l&&document.addEventListener("mousedown",n),()=>document.removeEventListener("mousedown",n)},[l]),e.jsxs("div",{className:"flex items-center justify-between pt-1 pb-3",children:[e.jsx("div",{className:"flex items-center gap-3",children:e.jsx("h1",{className:"text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight",children:"Warnings"})}),e.jsx("div",{className:"flex items-center gap-2",children:e.jsxs("div",{className:"relative",ref:a,children:[e.jsxs("button",{type:"button",onClick:()=>c(!l),className:"px-4 py-1.5 rounded-sm bg-[#1b62a5] hover:bg-[#154e85] text-white text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs",children:[e.jsx("span",{children:"Warnings"}),e.jsx("i",{className:`ri-arrow-down-s-line text-xs transition-transform duration-150 ${l?"rotate-180":""}`})]}),l&&e.jsxs("div",{onClick:n=>n.stopPropagation(),className:"absolute right-0 top-8 w-60 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100",children:[s&&e.jsxs("button",{type:"button",onClick:()=>{c(!1),t()},className:"w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer",children:[e.jsx("i",{className:"ri-add-circle-line text-sm text-[#1b62a5] shrink-0"}),e.jsx("span",{children:"Create New Employee Warning"})]}),e.jsxs(ve,{to:"/warnings/settings",onClick:()=>c(!1),className:"w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer border-t border-slate-100 dark:border-slate-700",children:[e.jsx("i",{className:"ri-settings-3-line text-sm text-slate-500 shrink-0"}),e.jsx("span",{children:"Warning Setting"})]})]})]})})]})}),re=[{id:"all",label:"All Date"},{id:"today",label:"Today"},{id:"this_week",label:"This week"},{id:"last_week",label:"Last week"},{id:"this_month",label:"This month"},{id:"last_month",label:"Last month"},{id:"this_year",label:"This year"},{id:"last_year",label:"Last year"},{id:"custom",label:"Custom range"}],We=d.memo(function({filterDateOption:t,setFilterDateOption:s,startDate:l,setStartDate:c,endDate:a,setEndDate:n}){const[m,o]=d.useState(!1),[r,u]=d.useState(t),[p,y]=d.useState(l),[v,x]=d.useState(a),j=d.useRef(null);d.useEffect(()=>{function _(w){j.current&&!j.current.contains(w.target)&&o(!1)}return m&&document.addEventListener("mousedown",_),()=>document.removeEventListener("mousedown",_)},[m]);const R=()=>{u(t),y(l),x(a),o(!m)},C=_=>{u(_),_!=="custom"&&(s(_),c(""),n(""),o(!1))},k=()=>{s("custom"),c(p),n(v),o(!1)},N=()=>{u(t),y(l),x(a),o(!1)},W=()=>{const _=new Date().getFullYear();if(t==="custom")return l&&a?`${H(l)} - ${H(a)}`:l?`From ${H(l)}`:a?`Until ${H(a)}`:"Custom range";if(l&&a)return`${H(l)} - ${H(a)}`;if(t==="this_year")return`01/01/${_} - 31/12/${_}`;if(t==="last_year")return`01/01/${_-1} - 31/12/${_-1}`;const w=re.find(h=>h.id===t);return w?w.label:`01/01/${_} - 31/12/${_}`},D=m||t!=="all";return e.jsxs("div",{className:"relative",ref:j,children:[e.jsxs("button",{type:"button",onClick:R,className:`px-3 py-1 text-xs rounded-full flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs font-medium border ${D?"bg-[#253C7D] text-white border-[#253C7D]":"bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`,children:[e.jsx("i",{className:`ri-calendar-line text-xs ${D?"text-white":"text-[#253C7D]"}`}),e.jsx("span",{children:W()}),e.jsx("i",{className:`ri-arrow-down-s-line text-xs ${D?"text-white/80":"text-slate-400"}`})]}),m&&e.jsxs("div",{onClick:_=>_.stopPropagation(),className:"absolute right-0 top-8 w-60 rounded-md bg-white border border-slate-200 shadow-xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1.5 text-xs font-sans",children:[re.map(_=>{const w=r===_.id;return e.jsx("button",{type:"button",onClick:()=>C(_.id),className:`w-full text-left px-3 py-1.5 rounded text-xs transition-colors cursor-pointer block ${w?"bg-[#253C7D] text-white font-medium":"bg-gray-50 hover:bg-gray-100 text-gray-700"}`,children:_.label},_.id)}),r==="custom"&&e.jsxs("div",{className:"pt-2 pb-1 space-y-2 border-t border-slate-100 mt-1",children:[e.jsxs("div",{children:[e.jsx("label",{className:"text-[10px] text-slate-500 font-medium block mb-0.5",children:"Start Date"}),e.jsx(se,{value:p,onChange:y,className:"w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:outline-none focus:border-[#253C7D]"})]}),e.jsxs("div",{children:[e.jsx("label",{className:"text-[10px] text-slate-500 font-medium block mb-0.5",children:"End Date"}),e.jsx(se,{value:v,onChange:x,className:"w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:outline-none focus:border-[#253C7D]"})]}),e.jsxs("div",{className:"pt-2 flex items-center justify-end gap-1.5",children:[e.jsx("button",{type:"button",onClick:N,className:"px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium cursor-pointer",children:"Cancel"}),e.jsx("button",{type:"button",onClick:k,className:"px-3 py-1 rounded bg-[#253C7D] hover:bg-[#1E3066] text-white text-xs font-medium cursor-pointer transition-colors",children:"Apply"})]})]})]})]})}),Pe=["Instruction","Verbal","First Written","Second Written","Final Warning","Notice","Suspense"];function pe(){const[i,t]=d.useState(Pe),[s,l]=d.useState(!0),c=d.useCallback(async()=>{try{l(!0);const{data:a,error:n}=await M.from("warning_types").select("id, name, status, display_order").eq("status","active").order("display_order",{ascending:!0}).order("name",{ascending:!0});if(n)console.warn("Could not load warning_types from database, using defaults:",n);else if(a&&a.length>0){const m=new Set,o=[];for(const r of a){const u=(r.name||"").trim(),p=u.toLowerCase();u&&!m.has(p)&&(m.add(p),o.push(u))}o.length>0&&t(o)}}catch(a){console.error("Error fetching warning type options:",a)}finally{l(!1)}},[]);return d.useEffect(()=>{c()},[c]),{options:i,loading:s,refreshOptions:c}}const Ae=d.memo(function({searchQuery:t,setSearchQuery:s,filterType:l,setFilterType:c,filterStatus:a,setFilterStatus:n,filterDateOption:m,setFilterDateOption:o,startDate:r,setStartDate:u,endDate:p,setEndDate:y,onExportCSV:v}){const x=de(),{options:j}=pe(),[R,C]=d.useState(!1);return e.jsxs("div",{className:"flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 mb-3",children:[e.jsxs("div",{className:"flex items-center w-full md:w-72",children:[e.jsx("div",{className:"relative flex-1",children:e.jsx("input",{type:"text",placeholder:"Search...",value:t,onChange:k=>s(k.target.value),className:"w-full pl-3 pr-2 py-1.5 text-xs bg-white border border-r-0 border-slate-300 rounded-l focus:outline-none focus:border-[#253C7D] text-slate-800"})}),e.jsx("button",{type:"button",title:"Search",className:"px-3 py-1.5 bg-[#253C7D] hover:bg-[#1E3066] text-white border border-[#253C7D] rounded-r flex items-center justify-center cursor-pointer transition-colors shadow-2xs",children:e.jsx("i",{className:"ri-search-line text-xs"})})]}),e.jsxs("div",{className:"flex items-center gap-1.5 flex-wrap justify-end",children:[v&&e.jsxs("div",{className:"relative",children:[e.jsxs("button",{type:"button",onClick:()=>C(!R),className:"px-2.5 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs",children:[e.jsx("i",{className:"ri-download-2-line text-xs"}),e.jsx("span",{children:"Export"}),e.jsx("i",{className:"ri-arrow-down-s-line text-[10px] text-slate-400"})]}),R&&e.jsx("div",{className:"absolute right-0 top-7 w-36 bg-white border border-slate-200 rounded shadow-lg py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100",children:e.jsxs("button",{type:"button",onClick:()=>{C(!1),v()},className:"w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer",children:[e.jsx("i",{className:"ri-file-text-line text-[#253C7D] text-sm"}),e.jsx("span",{children:"CSV (.csv)"})]})})]}),e.jsxs("select",{value:l,onChange:k=>c(k.target.value),className:"px-3 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 cursor-pointer focus:outline-none focus:border-[#253C7D] shadow-2xs",children:[e.jsx("option",{value:"",children:"Warning Type"}),j.map(k=>e.jsx("option",{value:k,children:k},k))]}),e.jsx(We,{filterDateOption:m,setFilterDateOption:o,startDate:r,setStartDate:u,endDate:p,setEndDate:y}),e.jsxs("select",{value:a,onChange:k=>n(k.target.value),className:"px-3 py-1 text-xs border border-slate-300 rounded-full bg-white text-slate-700 hover:bg-slate-50 cursor-pointer focus:outline-none focus:border-[#253C7D] shadow-2xs",children:[e.jsx("option",{value:"",children:"Status"}),e.jsx("option",{value:"Recorded",children:"Recorded"}),e.jsx("option",{value:"open",children:"Open"}),e.jsx("option",{value:"resolved",children:"Resolved"})]}),e.jsx("button",{type:"button",title:"Warning Settings",onClick:()=>x("/disciplinary/settings"),className:"w-7 h-7 rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer shadow-2xs transition-colors",children:e.jsx("i",{className:"ri-settings-3-line text-xs"})})]})]})}),Me=d.memo(function({isOpen:t,onClose:s,buttonRef:l,record:c,onView:a,onEdit:n,onVoid:m,onDelete:o}){const[r,u]=d.useState(null);return d.useEffect(()=>{if(t&&l.current){const p=l.current.getBoundingClientRect(),y=window.innerHeight-p.bottom,v=window.innerWidth-p.right;y<220&&p.top>200?u({bottom:window.innerHeight-p.top+6,right:Math.max(12,v)}):u({top:p.bottom+6,right:Math.max(12,v)})}},[t,l]),!t||!r?null:we.createPortal(e.jsxs(e.Fragment,{children:[e.jsx("div",{className:"fixed inset-0 z-[9998] cursor-default",onClick:p=>{p.stopPropagation(),s()}}),e.jsxs("div",{style:{position:"fixed",top:r.top!==void 0?`${r.top}px`:void 0,bottom:r.bottom!==void 0?`${r.bottom}px`:void 0,right:`${r.right}px`},className:"w-60 bg-white border border-slate-200/95 rounded-md shadow-2xl py-1.5 z-[9999] animate-in fade-in zoom-in-95 duration-100 text-left text-neutral-700 font-sans select-none text-xs",onClick:p=>p.stopPropagation(),children:[e.jsxs("button",{type:"button",onClick:()=>{s(),a(c)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-eye-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"View this employee warning"})]}),n&&e.jsxs("button",{type:"button",onClick:()=>{s(),n(c)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-edit-box-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"Edit this employee warning"})]}),m&&e.jsxs("button",{type:"button",onClick:()=>{s(),m(c)},className:"w-full px-3.5 py-2 text-xs text-neutral-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors",children:[e.jsx("i",{className:"ri-file-reduce-line text-sm text-neutral-500 shrink-0"}),e.jsx("span",{children:"Void this employee warning"})]}),o&&e.jsxs("button",{type:"button",onClick:()=>{s(),o(c)},className:"w-full px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer font-normal transition-colors border-t border-slate-100",children:[e.jsx("i",{className:"ri-delete-bin-line text-sm text-rose-500 shrink-0"}),e.jsx("span",{children:"Delete this employee warning"})]})]})]}),document.body)}),Ie=d.memo(function({record:t,index:s,onSelectRecord:l,onEditRecord:c,onVoidRecord:a,onDeleteRecord:n}){var R,C;const[m,o]=d.useState(!1),r=d.useRef(null),u=t.employees,p=t.warning_type||t.type||"Warning",y=U(t.warning_date||t.incident_date),v=z(t.description),x=z(t.employee_promise),j=t.status==="voided"||t.status==="void";return e.jsxs("tr",{onClick:()=>l(t),className:"hover:bg-slate-50/70 transition-colors cursor-pointer group",children:[e.jsx("td",{className:"px-4 py-3 text-slate-500 font-semibold align-top",children:s}),e.jsx("td",{className:"px-4 py-3 font-semibold text-slate-800 whitespace-nowrap align-top",children:p}),e.jsx("td",{className:"px-4 py-3 text-slate-700 font-medium whitespace-nowrap align-top",children:y}),e.jsx("td",{className:"px-4 py-3 whitespace-nowrap align-top",children:e.jsxs("div",{className:"flex items-center gap-2.5",children:[u!=null&&u.avatar_url?e.jsx("img",{src:u.avatar_url,alt:"",className:"w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200"}):e.jsx("div",{className:"w-9 h-9 rounded-full bg-[#253C7D] text-white flex items-center justify-center text-xs font-black shrink-0",children:u&&(((R=u.last_name)==null?void 0:R[0])||((C=u.first_name)==null?void 0:C[0]))||"?"}),e.jsxs("div",{children:[e.jsx("p",{className:"font-bold text-slate-900 group-hover:text-[#253C7D] transition-colors leading-tight",children:u?O(u):"—"}),(u==null?void 0:u.employee_id)&&e.jsx("span",{className:"inline-block mt-0.5 font-mono text-[10px] font-bold px-1.5 py-0.2 rounded border border-slate-200 text-slate-600 bg-white",children:u.employee_id})]})]})}),e.jsx("td",{className:"px-4 py-3 max-w-xs align-top",children:e.jsx("div",{className:"text-slate-700 whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]",title:v,children:v})}),e.jsx("td",{className:"px-4 py-3 max-w-xs align-top",children:e.jsx("div",{className:"text-slate-700 whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]",title:x,children:x})}),e.jsx("td",{className:"px-4 py-3 text-center whitespace-nowrap align-top",children:j?e.jsx("span",{className:"inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200 text-slate-600",children:"Voided"}):e.jsx("span",{className:"inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#20B2AA] text-white",children:"Recorded"})}),e.jsxs("td",{className:"px-4 py-3 text-right whitespace-nowrap relative align-top",onClick:k=>k.stopPropagation(),children:[e.jsx("button",{ref:r,type:"button",onClick:()=>o(!m),className:`w-7 h-7 inline-flex items-center justify-center rounded cursor-pointer transition-colors ${m?"bg-[#253C7D] text-white border border-[#253C7D]":"border border-sky-500 text-sky-500 hover:bg-sky-50"}`,title:"Settings",children:e.jsx("i",{className:"ri-settings-3-line text-sm"})}),e.jsx(Me,{isOpen:m,onClose:()=>o(!1),buttonRef:r,record:t,onView:l,onEdit:c,onVoid:a,onDelete:n})]})]})}),Le=d.memo(function({records:t,onSelectRecord:s,onEditRecord:l,onVoidRecord:c,onDeleteRecord:a}){return t.length===0?e.jsx("div",{className:"bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-400",children:"No warning records found"}):e.jsx("div",{className:"bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs font-sans",children:e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full text-left text-xs border-collapse",children:[e.jsx("thead",{children:e.jsxs("tr",{className:"border-b border-slate-200 bg-slate-50/70 text-slate-700 font-bold text-xs",children:[e.jsx("th",{className:"px-4 py-3.5 w-14",children:"No."}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Warning Type"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsxs("div",{className:"leading-tight",children:[e.jsx("div",{children:"Warning"}),e.jsx("div",{children:"Date"})]}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Employee"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 min-w-[220px]",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Description of Violation"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 min-w-[220px]",children:e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("span",{children:"Employee Promise"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 text-center w-24 whitespace-nowrap",children:e.jsxs("div",{className:"flex items-center justify-center gap-1",children:[e.jsx("span",{children:"Status"}),e.jsx("i",{className:"ri-arrow-up-down-line text-slate-300 text-[11px]"})]})}),e.jsx("th",{className:"px-4 py-3.5 text-right w-16"})]})}),e.jsx("tbody",{className:"divide-y divide-slate-100",children:t.map((n,m)=>e.jsx(Ie,{record:n,index:m+1,onSelectRecord:s,onEditRecord:l,onVoidRecord:c,onDeleteRecord:a},n.id))})]})})})}),Oe=d.memo(function({record:t}){var w,h,E,f,F,T,$,b,A,g;const[s,l]=d.useState(null),[c,a]=d.useState(!1);d.useEffect(()=>{if(!t.employee_id)return;let I=!0;return M.from("employees").select("*, branches(name), work_locations:default_work_location_id(name), manager:reports_to(first_name, last_name, role)").eq("id",t.employee_id).maybeSingle().then(({data:L})=>{I&&L&&l(L)}),()=>{I=!1}},[t.employee_id]);const n=s||t.employees,m=n?O(n):"—",o=(s==null?void 0:s.avatar_url)||((w=t.employees)==null?void 0:w.avatar_url),r=(s==null?void 0:s.employee_code)||(s==null?void 0:s.biometric_user_id)||((h=t.employees)==null?void 0:h.employee_id)||"3783",u=(s==null?void 0:s.position)||(s==null?void 0:s.role)||((E=t.employees)==null?void 0:E.role)||"Staff",p=u.toLowerCase().startsWith("staff")?u:`Staff, ${u}`,y=(s==null?void 0:s.department)||(s==null?void 0:s.division)||((f=t.employees)==null?void 0:f.department)||"General",v=(s==null?void 0:s.line_manager)||(s!=null&&s.manager?O(s.manager):"Unknown"),x=s!=null&&s.employment_type?s.employment_type.toUpperCase():"FULL-TIME",j=s!=null&&s.contract_type?s.contract_type.toUpperCase():"PERMANENT (UDC)",R=(s==null?void 0:s.site)||((F=s==null?void 0:s.work_locations)==null?void 0:F.name)||((T=s==null?void 0:s.branches)==null?void 0:T.name)||(($=t.branches)==null?void 0:$.name)||"8887",C=(s==null?void 0:s.join_date)||(s==null?void 0:s.start_date)||((b=t.employees)==null?void 0:b.join_date)||"2025-07-28",k=U(C),N=(s==null?void 0:s.contract_rate_currency)||"USD",W=(s==null?void 0:s.contract_rate_frequency)||"Monthly",D=c?String((s==null?void 0:s.basic_salary)||(s==null?void 0:s.contract_rate)||"500"):"*****",_=s!=null&&s.status&&s.status.toLowerCase()!=="active"?s.status.replace(/_/g," ").toUpperCase():"Employed";return e.jsxs("div",{className:"bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row items-start gap-6",children:[e.jsxs("div",{className:"w-16 flex flex-col items-center shrink-0 pt-0.5",children:[o?e.jsx("img",{src:o,alt:"",className:"w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover shrink-0 border border-slate-200",style:{width:64,height:64}}):e.jsx("div",{className:"w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#253C7D] text-white font-bold text-sm flex items-center justify-center shrink-0",style:{width:64,height:64},children:n?((A=n.last_name)==null?void 0:A[0])||((g=n.first_name)==null?void 0:g[0])||"E":"EM"}),e.jsx("span",{className:"mt-2 px-2.5 py-0.5 text-[10px] font-bold text-white bg-[#14b8a6] rounded shadow-2xs text-center whitespace-nowrap",children:_})]}),e.jsxs("div",{className:"flex-1 w-full",children:[e.jsx("h4",{className:"text-sm font-bold text-slate-800 mb-3",children:m}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-y-3.5 gap-x-8 text-xs",children:[e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:r}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Employee Code"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:p}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Position"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700 uppercase",children:y}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Department"})]})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:v}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Supervisor"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:x}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Employee Type"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:j}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Contract Type"})]})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:R}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Site"})]}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center gap-1.5 flex-wrap",children:[e.jsxs("span",{className:"font-normal text-slate-700",children:[N," ",D]}),e.jsx("span",{className:"px-1.5 py-0.2 text-[9px] font-bold bg-[#3b82f6] text-white rounded",children:W}),e.jsx("span",{className:"px-1.5 py-0.2 text-[9px] font-bold bg-[#60a5fa] text-white rounded",children:"Gross"}),e.jsx("button",{type:"button",onClick:()=>a(!c),title:c?"Hide salary":"Show salary",className:"cursor-pointer text-slate-400 hover:text-slate-600 ml-0.5",children:e.jsx("i",{className:c?"ri-eye-off-line text-xs":"ri-eye-line text-xs"})})]}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal mt-0.5",children:"Rate"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"font-normal text-slate-700",children:k}),e.jsx("p",{className:"text-[11px] text-slate-400 font-normal",children:"Joining Date"})]})]})]})]})]})}),Ve=d.memo(function({record:t}){const[s,l]=d.useState(!1),c=t.warning_type||t.type||"First Written",a=U(t.warning_date||t.incident_date),n=z(t.description),m=z(t.action_to_take||t.action_taken),o=z(t.employee_promise),r=(t.remark||t.notes||"").replace(/\[VOIDED\]/gi,"").trim();return e.jsxs("div",{className:"overflow-y-auto overflow-x-hidden p-6 space-y-7 flex-1 text-xs font-sans min-h-0 bg-white",children:[e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"EMPLOYEE INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsx(Oe,{record:t})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"WARNING INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsxs("div",{className:"space-y-3 text-xs",children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Warning Type"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:c})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Alert Day After Warning(day)"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:"7"})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Stop Alert After Alert Day(day)"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:"3"})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Warning Date"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1",children:a})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Description of Violation"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:n})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Action to Be Taken"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:m})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Employee Promise"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:o})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0",children:"Remark"}),e.jsx("span",{className:"text-slate-800 font-normal flex-1 font-['Kantumruy_Pro',sans-serif] leading-relaxed whitespace-pre-line",children:r||""})]})]})]}),e.jsxs("div",{children:[e.jsx("h3",{className:"text-xs font-bold text-sky-600 uppercase tracking-wider",children:"ATTACHMENT INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-1.5 mb-4"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6",children:[e.jsx("span",{className:"sm:w-56 text-slate-600 font-normal shrink-0 pt-1",children:"Attachment"}),e.jsxs("div",{className:"flex-1 w-full space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-1 text-[11px] text-slate-400",children:[e.jsx("i",{className:"ri-upload-cloud-line"}),e.jsx("span",{children:"Drop file here or"}),e.jsx("span",{className:"text-sky-600 hover:underline cursor-pointer",children:"Browse"})]}),t.document_url?e.jsxs("div",{className:"w-full",children:[e.jsxs("div",{className:"flex items-center justify-between text-xs py-1",children:[e.jsxs("button",{type:"button",onClick:()=>l(!0),className:"flex items-center gap-2 group cursor-pointer text-left focus:outline-none",title:"Click to preview document",children:[e.jsx("span",{className:"w-6 h-6 border border-slate-800 group-hover:border-sky-600 rounded flex items-center justify-center text-slate-800 group-hover:text-sky-600 text-xs shrink-0 transition-colors",children:e.jsx("i",{className:"ri-image-line text-xs"})}),e.jsx("span",{className:"text-slate-700 group-hover:text-sky-600 underline font-medium truncate max-w-md transition-colors",children:t.document_name||"photo_2026-09-12_11-24-47.jpg"})]}),e.jsxs("div",{className:"flex items-center gap-3 text-slate-400 text-xs",children:[e.jsx("span",{children:"184 KB"}),e.jsx("i",{className:"ri-close-line cursor-pointer hover:text-slate-700 text-sm"})]})]}),e.jsx("div",{className:"w-full h-1 bg-[#22c55e] rounded-full mt-1"})]}):e.jsx("div",{className:"w-full",children:e.jsx("div",{className:"flex items-center justify-between text-xs py-1 text-slate-400",children:e.jsx("span",{className:"italic",children:"No file attached"})})})]})]})]}),s&&t.document_url&&e.jsx(me,{url:t.document_url,fileName:t.document_name||"Attachment Document",onClose:()=>l(!1)})]})}),ze=d.memo(function({record:t,onClose:s,onDelete:l}){const[c,a]=d.useState(null);if(d.useEffect(()=>{if(!(t!=null&&t.employee_id))return;let r=!0;return M.from("employees").select("*, branches(name), work_locations:default_work_location_id(name), manager:reports_to(first_name, last_name, role)").eq("id",t.employee_id).maybeSingle().then(({data:u})=>{r&&u&&a(u)}),()=>{r=!1}},[t==null?void 0:t.employee_id]),!t)return null;const n=U(t.warning_date||t.incident_date),m=t.status==="voided"||t.status==="void"||t.remark&&t.remark.includes("[VOIDED]"),o=()=>{try{Ee(t,c)}catch{window.print()}};return e.jsx("div",{className:"fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xs overflow-y-auto",onClick:s,children:e.jsxs("div",{className:"bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 font-sans",onClick:r=>r.stopPropagation(),children:[e.jsxs("div",{className:"px-6 py-4 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between shrink-0",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"w-10 h-10 rounded-xl bg-[#253C7D] text-white flex items-center justify-center text-lg font-bold shadow-xs shrink-0",children:e.jsx("i",{className:"ri-file-warning-line"})}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("h3",{className:"text-base font-black text-slate-900",children:"Employee Warning Detail"}),m?e.jsx("span",{className:"px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-200 text-slate-700 border border-slate-300",children:"Voided"}):e.jsx("span",{className:"px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#20B2AA] text-white",children:"Recorded"})]}),e.jsxs("p",{className:"text-[11px] text-slate-500 font-medium mt-0.5",children:["Issued on ",n," • Recorded by ",t.created_by||"HR Admin"]})]})]}),e.jsx("button",{type:"button",onClick:s,className:"w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-close-line text-lg"})})]}),e.jsx(Ve,{record:t}),e.jsxs("div",{className:"px-6 py-3.5 bg-slate-50/90 border-t border-slate-200 flex items-center justify-between shrink-0",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[l&&e.jsxs("button",{type:"button",onClick:()=>{window.confirm("Are you sure you want to delete this warning record?")&&(l(t),s())},className:"px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-delete-bin-line mr-1"}),"Delete"]}),e.jsxs("button",{type:"button",onClick:o,className:"px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs",children:[e.jsx("i",{className:"ri-printer-line text-slate-500"}),"Print / PDF"]})]}),e.jsx("button",{type:"button",onClick:s,className:"px-5 py-2 text-xs font-bold text-white rounded-lg transition-colors cursor-pointer shadow-xs hover:opacity-95",style:{background:"#253C7D"},children:"Close"})]})]})})}),Be=d.memo(function({employees:t,newRecord:s,handleFieldChange:l}){const c=d.useMemo(()=>{const n=[...t];return n.sort((m,o)=>{const r=oe(m.employee_id,o.employee_id);return r!==0?r:O(m).localeCompare(O(o))}),n},[t]),a=n=>{const m=n.target.value;l("employee_id",m);const o=t.find(r=>r.id===m);o!=null&&o.branch_id&&l("branch_id",o.branch_id)};return e.jsxs("div",{className:"space-y-4",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"EMPLOYEE INFO"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Employee ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsxs("div",{className:"w-full sm:w-[350px] relative",children:[e.jsxs("select",{required:!0,value:s.employee_id,onChange:a,className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 appearance-none pr-8 cursor-pointer",children:[e.jsx("option",{value:"",children:"Search..."}),c.map(n=>{const m=O(n),o=n.employee_id?`(${n.employee_id})`:"",r=n.role||n.department||"Staff";return e.jsxs("option",{value:n.id,children:[m," ",o," - ",r]},n.id)})]}),e.jsx("i",{className:"ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"})]})]})]})}),Ue=d.memo(function({newRecord:t,handleFieldChange:s}){return e.jsxs(e.Fragment,{children:[e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Description of Violation ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(ee,{value:t.description||"",onChange:l=>s("description",l),placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Action to Be Taken ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(ee,{value:t.action_to_take||t.action_taken||"",onChange:l=>{s("action_to_take",l),s("action_taken",l)},placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:["Employee Promise ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"flex-1 max-w-3xl",children:e.jsx(ee,{value:t.employee_promise||"",onChange:l=>s("employee_promise",l),placeholder:"",minHeight:"140px"})})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 mb-4",children:[e.jsx("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right sm:pt-2",children:"Remark"}),e.jsx("div",{className:"w-full sm:w-[350px]",children:e.jsx("textarea",{rows:2,value:t.remark||t.notes||"",onChange:l=>{s("remark",l.target.value),s("notes",l.target.value)},placeholder:"Remark",className:"w-full p-2.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 transition-all resize-y"})})]})]})}),He=d.memo(function({newRecord:t,handleFieldChange:s}){const l=d.useRef(null),[c,a]=d.useState(!1),[n,m]=d.useState(null),o=r=>{r.preventDefault(),a(!1),r.dataTransfer.files&&r.dataTransfer.files[0]&&s("document_file",r.dataTransfer.files[0])};return e.jsxs("div",{className:"pt-2",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"ATTACHMENT INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-2 mb-6"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4",children:[e.jsx("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:"Attachment"}),e.jsxs("div",{className:"flex-1 max-w-3xl",children:[e.jsx("input",{type:"file",ref:l,className:"hidden",onChange:r=>{r.target.files&&r.target.files[0]&&s("document_file",r.target.files[0])}}),e.jsxs("div",{onDragOver:r=>{r.preventDefault(),a(!0)},onDragLeave:()=>a(!1),onDrop:o,onClick:()=>{var r;return(r=l.current)==null?void 0:r.click()},className:`border border-dashed rounded px-4 py-2 text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 ${c?"border-sky-500 bg-sky-50/50":"border-slate-300 hover:border-slate-400 bg-white"}`,children:[e.jsx("i",{className:"ri-upload-cloud-line text-sm text-slate-400"}),e.jsx("span",{className:"text-slate-600",children:"Drop file here or"}),e.jsx("span",{className:"text-[#0284c7] font-semibold hover:underline",children:"Browse"}),t.document_file&&e.jsxs("span",{className:"ml-2 font-bold text-slate-800 flex items-center gap-1",children:[e.jsxs("button",{type:"button",onClick:r=>{r.stopPropagation();const u=URL.createObjectURL(t.document_file);m({url:u,name:t.document_file.name})},className:"text-slate-800 hover:text-sky-600 underline cursor-pointer",title:"Click to view file",children:["(",t.document_file.name,")"]}),e.jsx("button",{type:"button",onClick:r=>{r.stopPropagation(),s("document_file",void 0)},className:"text-rose-500 hover:text-rose-700 ml-0.5 cursor-pointer",title:"Remove file",children:e.jsx("i",{className:"ri-close-line"})})]}),!t.document_file&&t.document_url&&e.jsx("span",{className:"ml-2 font-bold text-slate-800 flex items-center gap-1",children:e.jsxs("button",{type:"button",onClick:r=>{r.stopPropagation(),m({url:t.document_url,name:t.document_name||"Attachment"})},className:"text-slate-800 hover:text-sky-600 underline cursor-pointer",title:"Click to view file",children:["(",t.document_name||"Attached File",")"]})})]})]})]}),n&&e.jsx(me,{url:n.url,fileName:n.name,onClose:()=>m(null)})]})}),qe=d.memo(function({onBack:t,employees:s,newRecord:l,setNewRecord:c,saving:a,onSubmit:n,activeBranchId:m}){const[o,r]=d.useState(!1),{options:u}=pe(),p=d.useCallback((y,v)=>{c(x=>({...x,[y]:v}))},[c]);return e.jsxs("div",{className:"min-h-screen bg-[#F8FAFC] pb-16 font-sans",children:[e.jsxs("div",{className:"bg-white border-b border-slate-200 px-6 py-3.5 mb-6 sticky top-0 z-30 flex items-center justify-between",children:[e.jsx("h1",{className:"text-xl font-medium text-slate-600 tracking-tight",children:l.id?"Edit Employee Warning":"Create Employee Warning"}),e.jsxs("button",{type:"button",onClick:t,className:"inline-flex items-center gap-1.5 px-3 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium rounded transition-colors cursor-pointer",children:[e.jsx("i",{className:"ri-arrow-left-line text-sm"}),"Back"]})]}),e.jsx("div",{className:"max-w-6xl mx-auto px-4 sm:px-6",children:e.jsxs("form",{onSubmit:n,className:"bg-white border border-slate-200 rounded p-6 sm:p-8 space-y-6 shadow-2xs",children:[e.jsx(Be,{employees:s,newRecord:l,handleFieldChange:p,activeBranchId:m}),e.jsxs("div",{className:"pt-2",children:[e.jsx("div",{className:"text-sm font-bold text-[#0284c7] uppercase",children:"WARNING INFO"}),e.jsx("div",{className:"border-b border-slate-200 mt-2 mb-6"}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-4",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Warning Type ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsxs("div",{className:"w-full sm:w-[350px] relative",children:[e.jsxs("select",{required:!0,value:l.warning_type||l.type,onChange:y=>{p("warning_type",y.target.value),p("type",y.target.value),l.title||p("title",`${y.target.value} Notice`)},className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500 appearance-none pr-8 cursor-pointer",children:[e.jsx("option",{value:""}),u.map(y=>e.jsx("option",{value:y,children:y},y))]}),e.jsx("i",{className:"ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"})]})]}),e.jsxs("div",{className:"flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-5",children:[e.jsxs("label",{className:"sm:w-52 text-xs font-semibold text-slate-700 sm:text-right",children:["Warning Date ",e.jsx("span",{className:"text-rose-500",children:"*"})]}),e.jsx("div",{className:"w-full sm:w-[350px] relative",children:e.jsx(se,{required:!0,value:l.warning_date||l.incident_date,onChange:y=>{p("warning_date",y),p("incident_date",y)},className:"w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:border-sky-500"})})]}),e.jsx(Ue,{newRecord:l,handleFieldChange:p})]}),e.jsx(He,{newRecord:l,handleFieldChange:p}),e.jsxs("div",{className:"pt-4 flex items-center gap-2",children:[e.jsxs("div",{className:"relative inline-flex rounded",children:[e.jsxs("button",{type:"submit",disabled:a,className:"px-3.5 py-1.5 text-xs font-medium text-white bg-[#0284c7] hover:bg-sky-700 rounded-l flex items-center gap-1.5 cursor-pointer disabled:opacity-50",children:[e.jsx("i",{className:"ri-save-line text-sm"}),e.jsx("span",{children:a?"Saving...":"Save"})]}),e.jsx("button",{type:"button",onClick:()=>r(!o),disabled:a,className:"px-2 py-1.5 text-xs text-white bg-sky-700 hover:bg-sky-800 rounded-r border-l border-sky-500 cursor-pointer flex items-center",children:e.jsx("i",{className:"ri-arrow-down-s-fill text-xs"})}),o&&e.jsx("div",{className:"absolute left-0 bottom-full mb-1 w-36 bg-white border border-slate-200 rounded shadow-lg py-1 z-20 text-xs",children:e.jsx("button",{type:"submit",onClick:()=>r(!1),className:"w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700",children:"Save & Close"})})]}),e.jsxs("button",{type:"button",onClick:t,disabled:a,className:"px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 rounded transition-colors cursor-pointer flex items-center gap-1.5",children:[e.jsx("i",{className:"ri-close-line text-sm"}),e.jsx("span",{children:"Discard"})]})]})]})})]})}),Ye=d.memo(function({totalCount:t,pageSize:s,setPageSize:l,page:c,setPage:a,totalPages:n}){if(t===0)return null;const m=Math.min(c,n),o=(m-1)*s+1,r=Math.min(m*s,t),u=(p,y)=>{if(y<=7)return Array.from({length:y},(x,j)=>j+1);const v=[1];p>3&&v.push("...");for(let x=Math.max(2,p-1);x<=Math.min(y-1,p+1);x++)v.push(x);return p<y-2&&v.push("..."),v.push(y),v};return e.jsxs("div",{className:"flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-white border border-gray-200/80 rounded-2xl shadow-2xs mt-6",children:[e.jsxs("div",{className:"flex items-center gap-3 flex-wrap",children:[e.jsxs("p",{className:"text-xs text-gray-500 font-medium",children:["Showing ",e.jsx("span",{className:"font-bold text-gray-900",children:o}),"–",e.jsx("span",{className:"font-bold text-gray-900",children:r})," of ",e.jsx("span",{className:"font-bold text-gray-900",children:t})," cases"]}),e.jsxs("div",{className:"flex items-center gap-1.5",children:[e.jsx("span",{className:"text-xs text-gray-400",children:"Per page"}),e.jsx("select",{value:s,onChange:p=>{l(Number(p.target.value)),a(1)},className:"px-2 py-1 border border-gray-200 rounded-lg text-xs bg-gray-50 font-bold text-gray-700 focus:outline-none focus:border-[#253C7D] cursor-pointer",children:[6,9,18,36].map(p=>e.jsx("option",{value:p,children:p},p))})]})]}),e.jsxs("div",{className:"flex items-center gap-1",children:[e.jsx("button",{onClick:()=>a(p=>Math.max(1,p-1)),disabled:m===1,className:"w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-arrow-left-s-line"})}),u(m,n).map((p,y)=>p==="..."?e.jsx("span",{className:"w-8 h-8 flex items-center justify-center text-xs text-gray-400",children:"…"},`ellipsis-${y}`):e.jsx("button",{onClick:()=>a(p),className:`w-8 h-8 flex items-center justify-center rounded-xl text-xs font-bold transition-colors cursor-pointer ${p===m?"bg-[#253C7D] text-white shadow-xs":"text-gray-600 hover:bg-gray-100"}`,children:p},p)),e.jsx("button",{onClick:()=>a(p=>Math.min(n,p+1)),disabled:m===n,className:"w-8 h-8 flex items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer",children:e.jsx("i",{className:"ri-arrow-right-s-line"})})]})]})});function at(){const i=je(),t=de(),{can:s}=ce(),l=s("employees"),c=s("change-statuses")||s("movements")||s("employees"),a=s("exit")||s("employees"),n=s("warnings")||s("disciplinary")||s("employees"),m=s("complaints")||s("feedback")||s("employees"),{canManage:o,isSuperAdmin:r,userBranchName:u,activeBranchId:p,isPartnerBranchBlocked:y,employees:v,branches:x,loading:j,selectedRecord:R,setSelectedRecord:C,showModal:k,setShowModal:N,saving:W,newRecord:D,setNewRecord:_,filterType:w,setFilterType:h,filterStatus:E,setFilterStatus:f,searchQuery:F,setSearchQuery:T,filterDateOption:$,setFilterDateOption:b,startDate:A,setStartDate:g,endDate:I,setEndDate:L,pageSize:B,setPageSize:P,page:Y,setPage:K,filteredRecords:q,totalPages:G,pagedRecords:Q,handleCreateRecord:xe,handleEditRecord:ue,handleVoidRecord:he,handleDeleteRecord:ae,openCreateModal:J,handleExportCSV:fe}=Fe();d.useEffect(()=>{i.pathname.endsWith("/create")&&!k&&J()},[i.pathname,k,J]);const ne=d.useCallback(()=>{N(!1),i.pathname.endsWith("/create")&&t("/disciplinary")},[i.pathname,t,N]);return j&&q.length===0?e.jsxs("div",{className:"min-h-screen flex flex-col items-center justify-center bg-[#F8F9FB] dark:bg-slate-900",children:[e.jsx("div",{className:"w-9 h-9 border-3 border-[#253C7D] border-t-transparent rounded-full animate-spin mb-3"}),e.jsx("p",{className:"text-xs font-semibold text-gray-500",children:"Loading warning records..."})]}):y?e.jsxs("div",{className:"min-h-screen bg-[#F8F9FB] dark:bg-slate-900 p-5 sm:p-7 lg:p-8 font-sans",children:[e.jsx(le,{canManage:!1,onOpenCreateModal:()=>{},canViewEmployees:l,canViewChangeStatus:c,canViewExits:a,canViewWarnings:n,canViewComplaints:m}),e.jsx(Ne,{moduleName:"Employee Warnings",userBranchName:u,hasNoBranch:!1})]}):k?e.jsx(qe,{onBack:ne,employees:v,branches:x,newRecord:D,setNewRecord:_,saving:W,isSuperAdmin:r,activeBranchId:p,onSubmit:async X=>{X&&typeof X.preventDefault=="function"&&X.preventDefault(),await xe(D)&&ne()}}):e.jsxs("div",{className:"min-h-screen bg-[#F8F9FB] dark:bg-slate-900 p-5 sm:p-7 lg:p-8 font-sans",children:[e.jsx(le,{canManage:o,onOpenCreateModal:J,canViewEmployees:l,canViewChangeStatus:c,canViewExits:a,canViewWarnings:n,canViewComplaints:m}),e.jsxs("div",{className:"bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 sm:p-6 space-y-4 shadow-2xs",children:[e.jsx(Ae,{searchQuery:F,setSearchQuery:T,filterType:w,setFilterType:h,filterStatus:E,setFilterStatus:f,filterDateOption:$,setFilterDateOption:b,startDate:A,setStartDate:g,endDate:I,setEndDate:L,onExportCSV:fe}),e.jsx(Le,{records:Q,onSelectRecord:C,onEditRecord:o?ue:void 0,onVoidRecord:o?he:void 0,onDeleteRecord:o?ae:void 0}),q.length>0&&e.jsx("div",{className:"pt-2",children:e.jsx(Ye,{totalCount:q.length,pageSize:B,setPageSize:P,page:Y,setPage:K,totalPages:G})})]}),e.jsx(ze,{record:R,onClose:()=>C(null),onDelete:o?ae:void 0})]})}export{at as default};

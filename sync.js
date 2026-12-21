/* Lưu trữ cục bộ, đồng bộ Google Drive (appData), xuất/nhập JSON */
(function(root){
  var C=root.Core,CFG=root.VQ_CONFIG||{};
  var MAIN='vuquangit-data.json',BAK='vuquangit-backup-',KEEP=3;
  var $=function(i){return document.getElementById(i)};
  var VQ={events:{}};
  root.VQ=VQ;

  /* ---------- lưu cục bộ ---------- */
  function rep(k,v){return k.charAt(0)==='_'?undefined:v}
  VQ.load=function(){
    try{VQ.events=C.cleanDoc({events:JSON.parse(localStorage.getItem('vq_ev')||'{}')}).events}catch(e){VQ.events={}}
  };
  VQ.save=function(){try{localStorage.setItem('vq_ev',JSON.stringify(VQ.events,rep))}catch(e){}};
  VQ.upsert=function(ev){
    var now=Date.now();
    if(!ev.c)ev.c=now;
    ev.u=now;
    VQ.events[ev.id]=ev;VQ.save();
  };
  VQ.remove=function(id){VQ.events[id]={id:id,x:1,u:Date.now()};VQ.save()};
  VQ.doc=function(){
    var s=root.MT.snapshot();
    return {app:'vuquangit-suite',version:2,savedAt:Date.now(),events:VQ.events,calc:{hist:C.calcToMap(s.hist,s.tomb)}};
  };
  VQ.applyDoc=function(doc){
    VQ.events=doc.events;VQ.save();
    root.MT.apply(C.mapToCalc(doc.calc.hist));
    if(root.CAL)root.CAL.refresh();
  };
  var tt=null;
  VQ.toast=function(msg){var t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},3600)};
  VQ.info=function(){try{return JSON.parse(localStorage.getItem('vq_sync')||'null')}catch(e){return null}};

  function pad2(n){return n<10?'0'+n:''+n}
  function dmy(ms){var d=new Date(ms);return pad2(d.getDate())+'/'+pad2(d.getMonth()+1)+'/'+d.getFullYear()}
  function dmyhm(ms){var d=new Date(ms);return dmy(ms)+' '+pad2(d.getHours())+':'+pad2(d.getMinutes())}
  function sig(doc){
    function s(m){return Object.keys(m).sort().map(function(k){return [k,m[k]]})}
    return JSON.stringify([s(doc.events),s(doc.calc.hist)]);
  }
  function json(doc,pretty){return JSON.stringify(doc,rep,pretty?1:0)}

  /* ---------- Google Drive ---------- */
  var tok=null,tokExp=0;
  function loadGis(){
    return new Promise(function(res,rej){
      if(root.google&&root.google.accounts&&root.google.accounts.oauth2)return res();
      var s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';
      s.onload=function(){res()};
      s.onerror=function(){rej(new Error('Không tải được Google Sign-In. Kiểm tra kết nối mạng.'))};
      document.head.appendChild(s);
    });
  }
  function getToken(){
    if(tok&&Date.now()<tokExp-60000)return Promise.resolve(tok);
    return loadGis().then(function(){
      return new Promise(function(res,rej){
        var tc=root.google.accounts.oauth2.initTokenClient({
          client_id:CFG.GOOGLE_CLIENT_ID,
          scope:'https://www.googleapis.com/auth/drive.appdata',
          callback:function(r){
            if(r.error)return rej(new Error('Đăng nhập Google không thành công: '+r.error));
            tok=r.access_token;tokExp=Date.now()+(r.expires_in||3600)*1000;
            try{localStorage.setItem('vq_gd','1')}catch(e){}
            res(tok);
          },
          error_callback:function(){rej(new Error('Đăng nhập Google bị huỷ hoặc bị chặn'))}
        });
        var seen=false;try{seen=!!localStorage.getItem('vq_gd')}catch(e){}
        tc.requestAccessToken({prompt:seen?'':'consent'});
      });
    });
  }
  function api(token,path,opt){
    opt=opt||{};
    opt.headers=Object.assign({Authorization:'Bearer '+token},opt.headers||{});
    return fetch(path,opt).then(function(r){
      if(!r.ok){
        if(r.status===401){tok=null}
        return r.text().then(function(t){throw new Error('Drive lỗi '+r.status+(t?': '+t.slice(0,120):''))});
      }
      return r;
    });
  }
  var DRV='https://www.googleapis.com/drive/v3/files',UP='https://www.googleapis.com/upload/drive/v3/files';
  function listFiles(token){
    return api(token,DRV+'?spaces=appDataFolder&pageSize=100&fields='+encodeURIComponent('files(id,name)')).then(function(r){return r.json()}).then(function(j){return j.files||[]});
  }
  function download(token,id){return api(token,DRV+'/'+id+'?alt=media').then(function(r){return r.text()})}
  function create(token,name,text){
    var b='vqb'+Date.now(),body='--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:name,parents:['appDataFolder']})+
      '\r\n--'+b+'\r\nContent-Type: application/json\r\n\r\n'+text+'\r\n--'+b+'--';
    return api(token,UP+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:body}).then(function(r){return r.json()});
  }
  function update(token,id,text){
    return api(token,UP+'/'+id+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body:text});
  }
  function del(token,id){return api(token,DRV+'/'+id,{method:'DELETE'})}

  VQ.syncDrive=function(onStep){
    var say=onStep||function(){};
    if(!CFG.GOOGLE_CLIENT_ID)return Promise.reject(new Error('NOCLIENT'));
    var token,files,main,cloudText=null,cloud=null,merged,outText;
    say('Đăng nhập Google…');
    return getToken().then(function(t){token=t;say('Đọc dữ liệu trên Drive…');return listFiles(token)}).then(function(fs){
      files=fs;main=files.filter(function(f){return f.name===MAIN})[0];
      return main?download(token,main.id):null;
    }).then(function(txt){
      cloudText=txt;
      if(txt!==null){
        try{cloud=C.cleanDoc(JSON.parse(txt))}catch(e){cloud=null}
        if(!cloud)throw new Error('File dữ liệu trên Drive bị lỗi nên mình không ghi đè. Dữ liệu trên máy vẫn nguyên.');
      }
      var local=VQ.doc();
      merged=cloud?C.mergeDocs(local,cloud):local;
      VQ.applyDoc(merged);
      outText=json(merged);
      var changed=!cloud||sig(cloud)!==sig(merged);
      if(!changed)return null;
      say('Ghi lên Drive…');
      if(!main)return create(token,MAIN,outText);
      /* giữ bản cũ làm bản sao lưu trước khi ghi đè */
      var name=BAK+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
      return create(token,name,cloudText).then(function(){return update(token,main.id,outText)}).then(function(){
        return listFiles(token);
      }).then(function(fs2){
        var baks=fs2.filter(function(f){return f.name.indexOf(BAK)===0}).sort(function(a,b){return a.name<b.name?1:-1});
        return Promise.all(baks.slice(KEEP).map(function(f){return del(token,f.id)}));
      });
    }).then(function(){
      var n=C.count(merged),info={at:Date.now(),oldest:C.oldestEvent(merged),ev:n.events,hist:n.hist};
      try{localStorage.setItem('vq_sync',JSON.stringify(info))}catch(e){}
      return info;
    });
  };

  /* ---------- xuất / nhập JSON ---------- */
  VQ.exportJSON=function(){
    var doc=C.liveOnly(VQ.doc()),n=C.count(doc),d=new Date();
    var name='vuquangit-sao-luu-'+d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate())+'-'+pad2(d.getHours())+pad2(d.getMinutes())+'.json';
    var text=json(doc,true);
    function dl(){
      try{
        var url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
        var a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';
        document.body.appendChild(a);a.click();
        setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(url)},1500);
        VQ.toast('Đã xuất '+n.events+' sự kiện, '+n.hist+' dòng máy tính');
      }catch(e){VQ.toast('Không xuất được file')}
    }
    try{
      var file=new File([text],name,{type:'application/json'});
      if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
        navigator.share({files:[file]}).then(function(){VQ.toast('Đã xuất '+n.events+' sự kiện, '+n.hist+' dòng máy tính')}).catch(function(e){if(!e||e.name!=='AbortError')dl()});
        return;
      }
    }catch(e){}
    dl();
  };
  /* trả về {doc,calcOnly} hoặc null */
  VQ.parseImport=function(text){
    var data;
    try{data=JSON.parse(text)}catch(e){return null}
    if(data&&data.app==='vuquangit-suite'&&data.events&&data.calc){
      var d=C.cleanDoc(data);return d?{doc:d,calcOnly:false}:null;
    }
    var arr=Array.isArray(data)?data:(data&&Array.isArray(data.hist)?data.hist:null);
    if(arr&&(Array.isArray(data)||data.app==='vuquangit-calculator')){
      var hist={};
      arr.forEach(function(x){
        if(!x||typeof x.e!=='string'||typeof x.r!=='string')return;
        var h={e:x.e,r:x.r};
        if(typeof x.t==='number'&&x.t>0)h.t=x.t;
        if(typeof x.n==='string')h.n=x.n;
        h.id=C.histId(h);h.u=h.t||0;
        var c=C.cleanCalc(h);if(c)hist[c.id]=c;
      });
      return {doc:{events:{},calc:{hist:hist}},calcOnly:true};
    }
    return null;
  };
  VQ.importMerge=function(p){
    var local=VQ.doc(),file=p.doc;
    VQ.applyDoc(C.mergeDocs(local,{events:file.events,calc:file.calc}));
  };
  VQ.importReplace=function(p){
    var local=VQ.doc(),file=p.doc,now=Date.now();
    if(p.calcOnly){
      var ev={};for(var k in local.events)ev[k]=local.events[k];
      file={events:ev,calc:file.calc};
    }
    var out=C.replaceDoc(local,file,now);
    if(p.calcOnly)out.events=local.events;
    VQ.applyDoc(out);
  };

  /* ---------- menu Sao lưu ---------- */
  var pending=null;
  function panel(name){
    ['bkMain','bkImp','bkConf'].forEach(function(p){$(p).classList.toggle('show',p===name)});
  }
  function status(){
    var i=VQ.info(),t;
    if(!CFG.GOOGLE_CLIENT_ID)t='Chưa cài Client ID Google (xem README, file config.js).';
    else if(!i)t='Chưa đồng bộ lần nào.';
    else t='Đồng bộ lần cuối: '+dmyhm(i.at)+'\nDữ liệu từ: '+(i.oldest?dmy(i.oldest):'chưa có sự kiện')+'\nTrên Drive: '+i.ev+' sự kiện, '+i.hist+' dòng máy tính';
    $('bkSt').textContent=t;
  }
  VQ.openMenu=function(){panel('bkMain');pending=null;status();$('bk').classList.add('on')};
  VQ.closeMenu=function(){$('bk').classList.remove('on')};
  VQ.bind=function(){
    $('bkDim').addEventListener('click',VQ.closeMenu);
    $('bkSync').addEventListener('click',function(){
      var b=$('bkSync'),st=$('bkSt');
      if(b.disabled)return;
      b.disabled=true;
      VQ.syncDrive(function(m){st.textContent=m}).then(function(i){
        status();VQ.toast('Đã đồng bộ: '+i.ev+' sự kiện, '+i.hist+' dòng máy tính');
      }).catch(function(e){
        status();
        if(e.message==='NOCLIENT')VQ.toast('Chưa cài Client ID Google. Xem README.');
        else VQ.toast(e.message||'Đồng bộ không thành công');
      }).then(function(){b.disabled=false});
    });
    $('bkExp').addEventListener('click',function(){VQ.closeMenu();VQ.exportJSON()});
    $('bkImpBtn').addEventListener('click',function(){var f=$('bkFile');f.value='';f.click()});
    $('bkFile').addEventListener('change',function(){
      var f=this.files&&this.files[0];if(!f)return;
      var rd=new FileReader();
      rd.onload=function(){
        var p=VQ.parseImport(String(rd.result));
        if(!p){VQ.toast('Đây không phải file sao lưu hợp lệ');return}
        pending=p;var n=C.count(p.doc);
        $('bkImpT').textContent='File có '+(p.calcOnly?'':n.events+' sự kiện và ')+n.hist+' dòng lịch sử máy tính. Chọn cách nhập:';
        $('bkMergeD').textContent='Gộp: thêm bản ghi mới từ file, bản ghi trùng thì lấy bản mới hơn. Dữ liệu hiện tại được giữ.';
        $('bkReplD').textContent='Thay thế: xoá toàn bộ '+(p.calcOnly?'lịch sử máy tính':'sự kiện và lịch sử máy tính')+' trên máy rồi thay bằng nội dung file.';
        panel('bkImp');
      };
      rd.onerror=function(){VQ.toast('Không đọc được file')};
      rd.readAsText(f);
    });
    $('bkMerge').addEventListener('click',function(){
      if(!pending)return;VQ.importMerge(pending);pending=null;VQ.closeMenu();VQ.toast('Đã gộp dữ liệu từ file');
    });
    $('bkRepl').addEventListener('click',function(){
      if(!pending)return;
      $('bkConfT').textContent='Cảnh báo: toàn bộ '+(pending.calcOnly?'lịch sử máy tính':'sự kiện và lịch sử máy tính')+' hiện có trên máy sẽ bị xoá và thay bằng file. Nếu đã bật đồng bộ, lần đồng bộ sau sẽ xoá luôn trên Drive. Không thể hoàn tác. Chắc chắn thay thế?';
      panel('bkConf');
    });
    $('bkImpNo').addEventListener('click',function(){pending=null;panel('bkMain')});
    $('bkConfNo').addEventListener('click',function(){panel('bkImp')});
    $('bkConfYes').addEventListener('click',function(){
      if(!pending)return;VQ.importReplace(pending);pending=null;VQ.closeMenu();VQ.toast('Đã thay thế dữ liệu bằng nội dung file');
    });
  };
})(window);

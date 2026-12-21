/* Ngày lễ Việt Nam: tự thêm một lần vào danh sách sự kiện (lặp hàng năm, đúng lịch dương/âm).
   Mỗi ngày lễ là một sự kiện bình thường: sửa hoặc xoá được; đã xoá thì không tự thêm lại. */
(function(root){
  var VQ=root.VQ;if(!VQ)return;
  var VER='1',KEY='vq_hol',FIXED_U=1767225600000;
  var OFF='Nghỉ lễ chính thức. ',TT='Lễ truyền thống. ',KN='Ngày kỷ niệm. ';
  /* [mã, tên, 's' dương | 'l' âm, ngày, tháng, nhắc trước (ngày), ghi chú] */
  var H=[
    ['tet-duong','Tết Dương lịch','s',1,1,1,OFF+'Nghỉ 1 ngày.'],
    ['giao-thua','Giao thừa (cuối năm âm lịch)','l',30,12,1,OFF+'Ngày cuối năm âm lịch (29 nếu tháng thiếu). Tết Âm lịch nghỉ 5 ngày: ngày cuối năm và mùng 1 đến mùng 4.'],
    ['mung1','Mùng 1 Tết Nguyên đán','l',1,1,1,OFF],
    ['mung2','Mùng 2 Tết','l',2,1,1,OFF],
    ['mung3','Mùng 3 Tết','l',3,1,1,OFF],
    ['mung4','Mùng 4 Tết','l',4,1,1,OFF],
    ['hung-vuong','Giỗ Tổ Hùng Vương','l',10,3,1,OFF+'Mùng 10 tháng 3 âm lịch.'],
    ['30-4','Ngày Giải phóng miền Nam','s',30,4,1,OFF],
    ['1-5','Quốc tế Lao động','s',1,5,1,OFF],
    ['quoc-khanh','Quốc khánh','s',2,9,1,OFF+'Nghỉ thêm 1 ngày liền kề (1/9 hoặc 3/9) tuỳ năm, theo thông báo của Chính phủ.'],
    ['ram-gieng','Rằm tháng Giêng (Tết Nguyên tiêu)','l',15,1,0,TT],
    ['han-thuc','Tết Hàn thực','l',3,3,0,TT],
    ['phat-dan','Lễ Phật đản','l',15,4,0,TT],
    ['doan-ngo','Tết Đoan ngọ','l',5,5,0,TT],
    ['vu-lan','Lễ Vu lan','l',15,7,0,TT],
    ['trung-thu','Tết Trung thu','l',15,8,0,TT],
    ['ong-tao','Ông Công, Ông Táo chầu trời','l',23,12,0,TT],
    ['3-2','Ngày thành lập Đảng Cộng sản Việt Nam','s',3,2,0,KN],
    ['valentine','Lễ Tình nhân (Valentine)','s',14,2,0,KN],
    ['27-2','Ngày Thầy thuốc Việt Nam','s',27,2,0,KN],
    ['8-3','Quốc tế Phụ nữ','s',8,3,0,KN],
    ['19-5','Ngày sinh Chủ tịch Hồ Chí Minh','s',19,5,0,KN],
    ['1-6','Quốc tế Thiếu nhi','s',1,6,0,KN],
    ['28-6','Ngày Gia đình Việt Nam','s',28,6,0,KN],
    ['27-7','Ngày Thương binh Liệt sĩ','s',27,7,0,KN],
    ['20-10','Ngày Phụ nữ Việt Nam','s',20,10,0,KN],
    ['20-11','Ngày Nhà giáo Việt Nam','s',20,11,0,KN],
    ['22-12','Ngày thành lập Quân đội nhân dân Việt Nam','s',22,12,0,KN],
    ['giang-sinh','Giáng sinh (Noel)','s',25,12,0,KN]
  ];
  VQ.seedHolidays=function(){
    var done=null;try{done=localStorage.getItem(KEY)}catch(e){}
    if(done===VER)return false;
    var now=Date.now(),add=0;
    H.forEach(function(h,i){
      var id='hol-'+h[0];
      if(VQ.events[id])return;            /* đã có (kể cả đã xoá) thì giữ nguyên */
      VQ.events[id]={id:id,t:h[1],n:h[6]||'',ct:h[2],d:h[3],m:h[4],y:2000,lp:0,rp:'y',rd:h[5],c:now+i,u:FIXED_U};
      add++;
    });
    if(add)VQ.save();
    try{localStorage.setItem(KEY,VER)}catch(e){}
    return add>0;
  };
})(window);

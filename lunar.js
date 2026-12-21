/* Âm lịch Việt Nam (múi giờ UTC+7), thuật toán Hồ Ngọc Đức */
(function(root){
  var PI=Math.PI,TZ=7;
  function INT(d){return Math.floor(d)}

  function jdFromDate(dd,mm,yy){
    var a=INT((14-mm)/12),y=yy+4800-a,m=mm+12*a-3;
    var jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-INT(y/100)+INT(y/400)-32045;
    if(jd<2299161)jd=dd+INT((153*m+2)/5)+365*y+INT(y/4)-32083;
    return jd;
  }
  function jdToDate(jd){
    var a,b,c;
    if(jd>2299160){a=jd+32044;b=INT((4*a+3)/146097);c=a-INT(b*146097/4)}
    else{b=0;c=jd+32082}
    var d=INT((4*c+3)/1461),e=c-INT(1461*d/4),m=INT((5*e+2)/153);
    return [e-INT((153*m+2)/5)+1,m+3-12*INT(m/10),b*100+d-4800+INT(m/10)];
  }
  function newMoon(k){
    var T=k/1236.85,T2=T*T,T3=T2*T,dr=PI/180;
    var Jd1=2415020.75933+29.53058868*k+0.0001178*T2-0.000000155*T3;
    Jd1=Jd1+0.00033*Math.sin((166.56+132.87*T-0.009173*T2)*dr);
    var M=359.2242+29.10535608*k-0.0000333*T2-0.00000347*T3;
    var Mpr=306.0253+385.81691806*k+0.0107306*T2+0.00001236*T3;
    var F=21.2964+390.67050646*k-0.0016528*T2-0.00000239*T3;
    var C1=(0.1734-0.000393*T)*Math.sin(M*dr)+0.0021*Math.sin(2*dr*M);
    C1=C1-0.4068*Math.sin(Mpr*dr)+0.0161*Math.sin(dr*2*Mpr);
    C1=C1-0.0004*Math.sin(dr*3*Mpr);
    C1=C1+0.0104*Math.sin(dr*2*F)-0.0051*Math.sin(dr*(M+Mpr));
    C1=C1-0.0074*Math.sin(dr*(M-Mpr))+0.0004*Math.sin(dr*(2*F+M));
    C1=C1-0.0004*Math.sin(dr*(2*F-M))-0.0006*Math.sin(dr*(2*F+Mpr));
    C1=C1+0.0010*Math.sin(dr*(2*F-Mpr))+0.0005*Math.sin(dr*(2*Mpr+M));
    var dt;
    if(T<-11)dt=0.001+0.000839*T+0.0002261*T2-0.00000845*T3-0.000000081*T*T3;
    else dt=-0.000278+0.000265*T+0.000262*T2;
    return Jd1+C1-dt;
  }
  function sunLongitude(jdn){
    var T=(jdn-2451545.0)/36525,T2=T*T,dr=PI/180;
    var M=357.52910+35999.05030*T-0.0001559*T2-0.00000048*T*T2;
    var L0=280.46645+36000.76983*T+0.0003032*T2;
    var DL=(1.914600-0.004817*T-0.000014*T2)*Math.sin(dr*M);
    DL=DL+(0.019993-0.000101*T)*Math.sin(dr*2*M)+0.000290*Math.sin(dr*3*M);
    var L=(L0+DL)*dr;
    return L-PI*2*INT(L/(PI*2));
  }
  function sunLong30(dayNumber){return INT(sunLongitude(dayNumber-0.5-TZ/24)/PI*6)}
  function newMoonDay(k){return INT(newMoon(k)+0.5+TZ/24)}
  function lunarMonth11(yy){
    var off=jdFromDate(31,12,yy)-2415021,k=INT(off/29.530588853);
    var nm=newMoonDay(k);
    if(sunLong30(nm)>=9)nm=newMoonDay(k-1);
    return nm;
  }
  function leapMonthOffset(a11){
    var k=INT((a11-2415021.076998695)/29.530588853+0.5),last=0,i=1;
    var arc=sunLong30(newMoonDay(k+i));
    do{last=arc;i++;arc=sunLong30(newMoonDay(k+i))}while(arc!==last&&i<14);
    return i-1;
  }
  function solar2lunar(dd,mm,yy){
    var dayNumber=jdFromDate(dd,mm,yy),k=INT((dayNumber-2415021.076998695)/29.530588853);
    var monthStart=newMoonDay(k+1);
    if(monthStart>dayNumber)monthStart=newMoonDay(k);
    var a11=lunarMonth11(yy),b11=a11,ly;
    if(a11>=monthStart){ly=yy;a11=lunarMonth11(yy-1)}
    else{ly=yy+1;b11=lunarMonth11(yy+1)}
    var ld=dayNumber-monthStart+1,diff=INT((monthStart-a11)/29),leap=0,lm=diff+11;
    if(b11-a11>365){
      var lmd=leapMonthOffset(a11);
      if(diff>=lmd){lm=diff+10;if(diff===lmd)leap=1}
    }
    if(lm>12)lm-=12;
    if(lm>=11&&diff<4)ly-=1;
    return {d:ld,m:lm,y:ly,l:leap};
  }
  /* trả về [d,m,y] dương lịch, hoặc [0,0,0] nếu không tồn tại */
  function lunar2solar(ld,lm,ly,leap){
    var a11,b11;
    if(lm<11){a11=lunarMonth11(ly-1);b11=lunarMonth11(ly)}
    else{a11=lunarMonth11(ly);b11=lunarMonth11(ly+1)}
    var k=INT(0.5+(a11-2415021.076998695)/29.530588853),off=lm-11;
    if(off<0)off+=12;
    if(b11-a11>365){
      var lo=leapMonthOffset(a11),lmo=lo-2;
      if(lmo<0)lmo+=12;
      if(leap!==0&&lm!==lmo)return [0,0,0];
      else if(leap!==0||off>=lo)off+=1;
    }else if(leap!==0)return [0,0,0];
    return jdToDate(newMoonDay(k+off)+ld-1);
  }

  var CAN=['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
  var CHI=['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
  var HRANGE=['23-1','1-3','3-5','5-7','7-9','9-11','11-13','13-15','15-17','17-19','19-21','21-23'];
  var HD=[[0,1,3,6,8,9],[2,3,5,8,10,11],[0,1,4,5,7,10],[0,2,3,6,7,9],[2,4,5,8,9,11],[1,4,6,7,10,11]];
  var LM=['Giêng','Hai','Ba','Tư','Năm','Sáu','Bảy','Tám','Chín','Mười','M.Một','Chạp'];
  var TIET=['Xuân phân','Thanh minh','Cốc vũ','Lập hạ','Tiểu mãn','Mang chủng','Hạ chí','Tiểu thử','Đại thử','Lập thu','Xử thử','Bạch lộ','Thu phân','Hàn lộ','Sương giáng','Lập đông','Tiểu tuyết','Đại tuyết','Đông chí','Tiểu hàn','Đại hàn','Lập xuân','Vũ thủy','Kinh trập'];
  var WD=['Chủ Nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];

  function mod(a,n){return ((a%n)+n)%n}
  function dayCC(jd){return {can:mod(jd+9,10),chi:mod(jd+1,12)}}
  function yearCC(ly){return {can:mod(ly+6,10),chi:mod(ly+8,12)}}
  function monthCC(lm,ly){return {can:mod(yearCC(ly).can*2+lm+1,10),chi:mod(lm+1,12)}}
  function ccName(x){return CAN[x.can]+' '+CHI[x.chi]}
  function hourIdx(h){return INT((h+1)/2)%12}
  function hourCC(h,jd){var i=hourIdx(h);return {can:mod(dayCC(jd).can*2+i,10),chi:i}}
  function goodHours(jd){
    return HD[dayCC(jd).chi%6].map(function(i){return {chi:CHI[i],range:HRANGE[i],idx:i}});
  }
  function tiet(jd){return TIET[INT(sunLongitude(jd-0.5-TZ/24)/PI*12)]}
  function weekday(jd){return mod(jd+1,7)}

  var cache={};
  function lunarOfJD(jd){
    var c=cache[jd];
    if(c)return c;
    var s=jdToDate(jd);
    c=solar2lunar(s[0],s[1],s[2]);
    cache[jd]=c;
    return c;
  }
  function monthLength(jd){
    var l=lunarOfJD(jd),start=jd-(l.d-1);
    return lunarOfJD(start+29).d===30&&lunarOfJD(start+29).m===l.m?30:29;
  }
  function daysInMonth(y,m){return [31,(y%4===0&&y%100!==0)||y%400===0?29:28,31,30,31,30,31,31,30,31,30,31][m-1]}

  var api={jd:jdFromDate,date:jdToDate,solar2lunar:solar2lunar,lunar2solar:lunar2solar,lunarOfJD:lunarOfJD,
    monthLength:monthLength,daysInMonth:daysInMonth,dayCC:dayCC,yearCC:yearCC,monthCC:monthCC,hourCC:hourCC,
    ccName:ccName,goodHours:goodHours,tiet:tiet,weekday:weekday,hourIdx:hourIdx,
    CAN:CAN,CHI:CHI,LM:LM,WD:WD};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Lunar=api;
})(typeof window!=='undefined'?window:this);

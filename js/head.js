document.documentElement.classList.add("js");
if(location.protocol!=="file:")document.documentElement.classList.add("webfont");
try{if(localStorage.getItem("mds.v1"))document.documentElement.classList.add("saved")}catch(e){}

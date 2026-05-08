import fs from 'fs';
import fetch from 'node-fetch';
import FormData from 'form-data';

const uploadUguu = async (filePath) => {
 const form = new FormData();
 form.append('files[]', fs.createReadStream(filePath));

 const res = await fetch('https://uguu.se/upload', {
 method: 'POST',
 body: form,
 headers: form.getHeaders()
 });

 const data = await res.json();
 return Array.isArray(data) ? data[0].url : data.files?.[0];
};

uploadUguu('./thumbnail.jpg')
 .then(url => console.log('🔗', url))
 .catch(console.error);
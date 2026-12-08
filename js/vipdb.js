/* VIP-SHIRTS database client.
 * The data used to live in Firebase Firestore; it now lives on our own server (the NAS).
 * This file stands in for the Firebase compat SDK, so every page keeps calling
 * firebase.firestore().collection(...).doc(...).get() etc. exactly as before.
 * Supported: collection/doc/add/set(merge)/update/delete, where/orderBy/limit/get,
 * get({source:'cache'}), batch, FieldValue.{serverTimestamp,delete,increment,arrayUnion,arrayRemove},
 * Timestamp. Settings and persistence calls are accepted and ignored. */
(function () {
    'use strict';
    var API = (window.VIPDB_URL || 'https://spark.taildf6d08.ts.net:8443').replace(/\/$/, '');
    window.VIPDB_URL = API;
    var CACHE = 'vipdb:';

    function Timestamp(seconds, nanoseconds) { this.seconds = seconds; this.nanoseconds = nanoseconds || 0; }
    Timestamp.prototype.toMillis = function () { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); };
    Timestamp.prototype.toDate = function () { return new Date(this.toMillis()); };
    Timestamp.prototype.valueOf = function () { return this.toMillis(); };
    Timestamp.prototype.isEqual = function (o) { return o instanceof Timestamp && o.toMillis() === this.toMillis(); };
    Timestamp.prototype.toJSON = function () { return { seconds: this.seconds, nanoseconds: this.nanoseconds }; };
    Timestamp.fromMillis = function (ms) { return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6); };
    Timestamp.fromDate = function (d) { return Timestamp.fromMillis(d.getTime()); };
    Timestamp.now = function () { return Timestamp.fromMillis(Date.now()); };

    function FieldValue(op) { this.op = op; }
    var FV = {
        serverTimestamp: function () { return new FieldValue({ __op: 'serverTimestamp' }); },
        delete: function () { return new FieldValue({ __op: 'delete' }); },
        increment: function (n) { return new FieldValue({ __op: 'increment', n: n }); },
        arrayUnion: function () { return new FieldValue({ __op: 'arrayUnion', v: encode([].slice.call(arguments)) }); },
        arrayRemove: function () { return new FieldValue({ __op: 'arrayRemove', v: encode([].slice.call(arguments)) }); }
    };

    function encode(v) {
        if (v instanceof FieldValue) return v.op;
        if (v instanceof Timestamp) return { __ts: v.toMillis() };
        if (v instanceof Date) return { __ts: v.getTime() };
        if (v instanceof DocumentReference) return v.path;
        if (Array.isArray(v)) return v.map(encode);
        if (v && typeof v === 'object') {
            var o = {};
            Object.keys(v).forEach(function (k) { if (v[k] !== undefined) o[k] = encode(v[k]); });
            return o;
        }
        return v;
    }
    function decode(v) {
        if (Array.isArray(v)) return v.map(decode);
        if (v && typeof v === 'object') {
            if (typeof v.__ts === 'number' && Object.keys(v).length === 1) return Timestamp.fromMillis(v.__ts);
            var o = {};
            Object.keys(v).forEach(function (k) { o[k] = decode(v[k]); });
            return o;
        }
        return v;
    }

    function cacheGet(key) { try { var s = localStorage.getItem(CACHE + key); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
    function cacheSet(key, val) { try { localStorage.setItem(CACHE + key, JSON.stringify(val)); } catch (e) { /* full or blocked */ } }

    function call(method, path, body) {
        var opts = { method: method, headers: {} };
        if (body !== undefined) { opts.headers['content-type'] = 'application/json'; opts.body = JSON.stringify(body); }
        return fetch(API + path, opts).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (j) {
                if (!r.ok) {
                    var e = new Error(j.error || ('HTTP ' + r.status));
                    e.code = r.status === 404 ? 'not-found' : r.status === 400 ? 'invalid-argument' : 'unavailable';
                    throw e;
                }
                return j;
            });
        });
    }
    function fromCache(key) {
        var c = cacheGet(key);
        if (c) return Promise.resolve(c);
        var e = new Error('Not in cache'); e.code = 'unavailable';
        return Promise.reject(e);
    }

    // ---------- snapshots ----------
    function DocumentSnapshot(ref, data, fromCache) {
        this.ref = ref; this.id = ref.id; this.exists = data != null;
        this._data = data; this.metadata = { fromCache: !!fromCache, hasPendingWrites: false };
    }
    DocumentSnapshot.prototype.data = function () { return this._data == null ? undefined : decode(this._data); };
    DocumentSnapshot.prototype.get = function (field) {
        var d = this.data(); if (!d) return undefined;
        return field.split('.').reduce(function (x, k) { return x == null ? undefined : x[k]; }, d);
    };
    function QuerySnapshot(query, docs, fromCache) {
        this.query = query; this.docs = docs; this.size = docs.length; this.empty = docs.length === 0;
        this.metadata = { fromCache: !!fromCache, hasPendingWrites: false };
    }
    QuerySnapshot.prototype.forEach = function (fn, thisArg) { this.docs.forEach(fn, thisArg); };

    // ---------- references ----------
    function newId() {
        var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '';
        var b = new Uint8Array(20); crypto.getRandomValues(b);
        for (var i = 0; i < 20; i++) s += a[b[i] % 62];
        return s;
    }
    function docUrl(ref) { return '/api/db/' + encodeURIComponent(ref.parent.id) + '/' + encodeURIComponent(ref.id); }
    function updateData(args) {
        if (typeof args[0] === 'string') { var o = {}; for (var i = 0; i < args.length; i += 2) o[args[i]] = args[i + 1]; return o; }
        return args[0];
    }

    function DocumentReference(coll, id) { this.parent = coll; this.id = id; this.path = coll.id + '/' + id; this.firestore = db; }
    DocumentReference.prototype.get = function (opts) {
        var self = this, key = 'doc:' + this.path;
        var p = opts && opts.source === 'cache' ? fromCache(key) : call('GET', docUrl(this)).then(function (j) { cacheSet(key, j); return j; });
        return p.then(function (j) { return new DocumentSnapshot(self, j.data, opts && opts.source === 'cache'); });
    };
    DocumentReference.prototype.set = function (data, opts) {
        return call('PUT', docUrl(this), { data: encode(data), merge: !!(opts && (opts.merge || opts.mergeFields)) }).then(function () {});
    };
    DocumentReference.prototype.update = function () {
        return call('PATCH', docUrl(this), { data: encode(updateData(arguments)) }).then(function () {});
    };
    DocumentReference.prototype.delete = function () { return call('DELETE', docUrl(this)).then(function () {}); };
    DocumentReference.prototype.isEqual = function (o) { return o instanceof DocumentReference && o.path === this.path; };

    function Query(coll, where, orderBy, limit) { this._coll = coll; this._where = where || []; this._orderBy = orderBy || []; this._limit = limit || 0; this.firestore = db; }
    Query.prototype.where = function (f, op, v) { return new Query(this._coll, this._where.concat([[String(f), op, encode(v)]]), this._orderBy, this._limit); };
    Query.prototype.orderBy = function (f, dir) { return new Query(this._coll, this._where, this._orderBy.concat([[String(f), dir === 'desc' ? 'desc' : 'asc']]), this._limit); };
    Query.prototype.limit = function (n) { return new Query(this._coll, this._where, this._orderBy, n); };
    Query.prototype.get = function (opts) {
        var self = this, coll = this._coll;
        var qs = '?where=' + encodeURIComponent(JSON.stringify(this._where)) + '&orderBy=' + encodeURIComponent(JSON.stringify(this._orderBy)) + (this._limit ? '&limit=' + this._limit : '');
        var key = 'q:' + coll.id + qs, cached = opts && opts.source === 'cache';
        var p = cached ? fromCache(key) : call('GET', '/api/db/' + encodeURIComponent(coll.id) + qs).then(function (j) { cacheSet(key, j); return j; });
        return p.then(function (j) {
            return new QuerySnapshot(self, j.docs.map(function (d) { return new DocumentSnapshot(new DocumentReference(coll, d.id), d.data, cached); }), cached);
        });
    };

    function CollectionReference(id) { Query.call(this, this); this.id = id; this.path = id; }
    CollectionReference.prototype = Object.create(Query.prototype);
    CollectionReference.prototype.constructor = CollectionReference;
    CollectionReference.prototype.doc = function (id) { return new DocumentReference(this, id || newId()); };
    CollectionReference.prototype.add = function (data) {
        var ref = this.doc();
        return call('POST', '/api/db/' + encodeURIComponent(this.id), { id: ref.id, data: encode(data) }).then(function () { return ref; });
    };

    function WriteBatch() { this._ops = []; }
    WriteBatch.prototype.set = function (ref, data, opts) { this._ops.push({ op: 'set', coll: ref.parent.id, id: ref.id, data: encode(data), merge: !!(opts && opts.merge) }); return this; };
    WriteBatch.prototype.update = function (ref) { this._ops.push({ op: 'update', coll: ref.parent.id, id: ref.id, data: encode(updateData([].slice.call(arguments, 1))) }); return this; };
    WriteBatch.prototype.delete = function (ref) { this._ops.push({ op: 'delete', coll: ref.parent.id, id: ref.id }); return this; };
    WriteBatch.prototype.commit = function () { return this._ops.length ? call('POST', '/api/db-batch', { ops: this._ops }).then(function () {}) : Promise.resolve(); };

    var db = {
        collection: function (id) { return new CollectionReference(id); },
        doc: function (path) { var p = path.split('/'); return new CollectionReference(p[0]).doc(p[1]); },
        batch: function () { return new WriteBatch(); },
        settings: function () {},
        enablePersistence: function () { return Promise.resolve(); },
        enableNetwork: function () { return Promise.resolve(); },
        disableNetwork: function () { return Promise.resolve(); }
    };

    function firestore() { return db; }
    firestore.FieldValue = FV;
    firestore.Timestamp = Timestamp;
    firestore.CACHE_SIZE_UNLIMITED = -1;
    firestore.FieldPath = { documentId: function () { return '__name__'; } };

    // Upload an image file to our server. Resolves to its public URL.
    function uploadImage(file) {
        var fd = new FormData(); fd.append('image', file);
        return fetch(API + '/api/upload', { method: 'POST', body: fd }).then(function (r) { return r.json(); }).then(function (j) {
            if (!j.success) throw new Error(j.error || 'Upload failed');
            return j.data.url;
        });
    }

    var app = { name: '[DEFAULT]', options: {} };
    window.firebase = {
        apps: [],
        initializeApp: function (cfg) { app.options = cfg || {}; if (!this.apps.length) this.apps.push(app); return app; },
        app: function () { return app; },
        firestore: firestore,
        uploadImage: uploadImage
    };
})();

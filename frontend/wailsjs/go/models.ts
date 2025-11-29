export namespace service {
	
	export class Connection {
	    id: number;
	    name: string;
	    bootstrapServer: string;
	    useSSL: boolean;
	    insecureSkipVerify: boolean;
	    caPath: string;
	    certPath: string;
	    keyPath: string;
	
	    static createFrom(source: any = {}) {
	        return new Connection(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.bootstrapServer = source["bootstrapServer"];
	        this.useSSL = source["useSSL"];
	        this.insecureSkipVerify = source["insecureSkipVerify"];
	        this.caPath = source["caPath"];
	        this.certPath = source["certPath"];
	        this.keyPath = source["keyPath"];
	    }
	}
	export class ConsumerGroup {
	    id: string;
	    state: string;
	
	    static createFrom(source: any = {}) {
	        return new ConsumerGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.state = source["state"];
	    }
	}
	export class GroupOffset {
	    topic: string;
	    partition: number;
	    offset: number;
	
	    static createFrom(source: any = {}) {
	        return new GroupOffset(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.topic = source["topic"];
	        this.partition = source["partition"];
	        this.offset = source["offset"];
	    }
	}
	export class Topic {
	    name: string;
	    numPartitions: number;
	    replicationFactor: number;
	
	    static createFrom(source: any = {}) {
	        return new Topic(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.numPartitions = source["numPartitions"];
	        this.replicationFactor = source["replicationFactor"];
	    }
	}

}


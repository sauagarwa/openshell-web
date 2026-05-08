#[allow(dead_code)]
pub mod openshell {
    pub mod v1 {
        tonic::include_proto!("openshell.v1");
    }
    pub mod sandbox {
        pub mod v1 {
            tonic::include_proto!("openshell.sandbox.v1");
        }
    }
    pub mod datamodel {
        pub mod v1 {
            tonic::include_proto!("openshell.datamodel.v1");
        }
    }
    pub mod inference {
        pub mod v1 {
            tonic::include_proto!("openshell.inference.v1");
        }
    }
}

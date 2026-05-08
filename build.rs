fn main() -> Result<(), Box<dyn std::error::Error>> {
    tonic_build::configure()
        .build_server(false)
        .build_client(true)
        .type_attribute(".", "#[derive(serde::Serialize, serde::Deserialize)]")
        .message_attribute(".", "#[serde(default)]")
        // google.protobuf.Struct fields are not serde-compatible out of the box.
        // Mark them with serde(skip) so derive macros don't fail.
        .field_attribute(
            "openshell.v1.SandboxTemplate.resources",
            "#[serde(skip)]",
        )
        .field_attribute(
            "openshell.v1.SandboxTemplate.volume_claim_templates",
            "#[serde(skip)]",
        )
        .compile_protos(
            &[
                "proto/openshell.proto",
                "proto/sandbox.proto",
                "proto/datamodel.proto",
                "proto/inference.proto",
            ],
            &["proto/", "/usr/include/"],
        )?;
    Ok(())
}

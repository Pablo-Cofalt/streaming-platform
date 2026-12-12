plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
  id("org.jetbrains.kotlin.plugin.compose")
}

android {
  namespace = "com.streaming.tvnative"
  compileSdk = 37
  compileSdkMinor = 1

  defaultConfig {
    applicationId = "com.streaming.tvnative"
    minSdk = 24
    targetSdk = 36
    versionCode = 1
    versionName = "0.1.0"
  }

  buildTypes {
    release {
      isMinifyEnabled = true
      signingConfig = signingConfigs.getByName("debug")
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  buildFeatures { compose = true }
}

kotlin { jvmToolchain(17) }

dependencies {
  implementation(platform("androidx.compose:compose-bom:2026.12.00"))
  implementation("androidx.compose.ui:ui")
  implementation("androidx.compose.foundation:foundation")
  implementation("androidx.tv:tv-material:1.1.0")
  implementation("androidx.activity:activity-compose:1.13.0")
  implementation("io.coil-kt.coil3:coil-compose:3.7.0")
  implementation("io.coil-kt.coil3:coil-network-okhttp:3.7.0")
}

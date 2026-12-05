# CloudMeet JVB container image.
#
# Runtime layout mirrors the central cloudmeet-deploy service image for JVB
# (skills/server-build-deploy/docker/java-service.Dockerfile with SERVICE=jvb):
# digest-pinned jitsi base, OpenJDK 21 runtime, distribution at
# /usr/share/jitsi-videobridge, pinned docker-jitsi-meet lifecycle rootfs,
# s6-overlay /init entrypoint running as user s6.
#
# The build context is assembled by .github/workflows/release-jvb.yml:
#   distribution/  unpacked contents of the released cloudmeet-jvb-<version>.tar.gz
#   rootfs/        jitsi/docker-jitsi-meet jvb/rootfs at the pinned lifecycle commit
FROM ghcr.io/jitsi/base@sha256:03a73ca2e924e5770b9a0aa3f120c0907eb120142a48ef7f37be9764c6f94575
USER root
RUN apt-dpkg-wrap apt-get update && apt-dpkg-wrap apt-get install -y --no-install-recommends openjdk-21-jre-headless curl dnsutils iproute2 jq libpcap0.8 && apt-cleanup
COPY distribution/ /usr/share/jitsi-videobridge/
COPY rootfs/ /
RUN chmod 0755 /etc/s6-overlay/scripts/* && chmod 0755 /usr/share/jitsi-videobridge/*.sh
USER s6
ENTRYPOINT ["/init"]
CMD []
